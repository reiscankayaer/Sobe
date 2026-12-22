import { randomUUID } from 'node:crypto';
import {
  DEFAULT_WEAPON,
  ECONOMY,
  GAME,
  isMain,
  MEDKIT,
  MODES,
  ROOM,
  TEAM_SIZE,
  TEAMS,
  votesNeeded,
  WEAPON_IDS,
  WEAPONS,
  type GameMode,
  type HitClaim,
  type Hsv,
  type KillEvent,
  type RoomPhase,
  type RoomState,
  type ShopItem,
  type Team,
  type WeaponId,
} from '@lasertag/shared';
import { GameError } from './errors.ts';

export interface Player {
  id: string;
  token: string;
  name: string;
  socketId: string | null;
  ready: boolean;
  hp: number;
  kills: number;
  deaths: number;
  team: Team;
  color: Hsv | null;
  legs: Hsv | null;
  money: number;
  /** Bu maçta kazandığı para; sonraki maçın başlangıç parasına eklenir. */
  earned: number;
  bonus: number;
  owned: WeaponId[];
  medkits: number;
  wantsMore: boolean;
  weapon: WeaponId;
  /** Her silahın şarjöründeki mermi; silah değiştirmek şarjörü doldurmaz. */
  ammo: Record<WeaponId, number>;
  /** Atış hızı sınırı: sıradaki atışın olağan zamanı. */
  nextShotAt: number;
  reloadEndsAt: number | null;
  respawnAt: number | null;
  respawnTimer: NodeJS.Timeout | null;
  dropTimer: NodeJS.Timeout | null;
}

const fullAmmo = () =>
  Object.fromEntries(WEAPON_IDS.map((id) => [id, WEAPONS[id].magazineSize])) as Record<WeaponId, number>;

export interface RoomHooks {
  onChange: (room: Room) => void;
  onKill: (room: Room, kill: KillEvent) => void;
  onEmpty: (room: Room) => void;
}

/**
 * Tek bir odanın durum makinesi: lobby -> prep -> playing -> ended -> lobby.
 * Socket.io'yu bilmez; değişiklikleri hook'larla bildirir.
 */
export class Room {
  readonly code: string;
  mode: GameMode;
  phase: RoomPhase = 'lobby';
  startMoney: number = ECONOMY.defaultStartMoney;
  hostId = '';
  readonly players = new Map<string, Player>();

  private phaseEndsAt: number | null = null;
  private phaseTimer: NodeJS.Timeout | null = null;
  private readonly hooks: RoomHooks;

  constructor(code: string, mode: GameMode, hooks: RoomHooks) {
    this.code = code;
    this.mode = mode;
    this.hooks = hooks;
  }

  join(name: string, socketId: string): Player {
    if (this.phase !== 'lobby') throw new GameError('MATCH_RUNNING');
    if (this.players.size >= MODES[this.mode].maxPlayers) throw new GameError('ROOM_FULL');
    const key = name.toLocaleLowerCase('tr');
    for (const p of this.players.values()) {
      if (p.name.toLocaleLowerCase('tr') === key) throw new GameError('NAME_TAKEN');
    }

    const player: Player = {
      id: randomUUID(),
      token: randomUUID(),
      name,
      socketId,
      ready: false,
      hp: GAME.maxHp,
      kills: 0,
      deaths: 0,
      team: this.smallerTeam(),
      color: null,
      legs: null,
      money: this.startMoney,
      earned: 0,
      bonus: 0,
      owned: [DEFAULT_WEAPON],
      medkits: 0,
      wantsMore: false,
      weapon: DEFAULT_WEAPON,
      ammo: fullAmmo(),
      nextShotAt: 0,
      reloadEndsAt: null,
      respawnAt: null,
      respawnTimer: null,
      dropTimer: null,
    };
    this.players.set(player.id, player);
    this.hostId ||= player.id;
    this.changed();
    return player;
  }

  /** Oyuncuyu yeni sokete bağlar; varsa yerini aldığı eski soketi döner. */
  rejoin(token: string, socketId: string): { player: Player; replaced: string | null } {
    const player = [...this.players.values()].find((p) => p.token === token);
    if (!player) throw new GameError('SESSION_EXPIRED');
    const replaced = player.socketId === socketId ? null : player.socketId;
    this.clearDropTimer(player);
    player.socketId = socketId;
    this.changed();
    return { player, replaced };
  }

  /** Bağlantı koptu: yer bir süre tutulur, dönmezse oyuncu odadan çıkarılır. */
  disconnect(playerId: string, socketId: string): void {
    const player = this.players.get(playerId);
    // Oyuncu bu arada başka soketle döndüyse eski soketin kopması önemsizdir.
    if (!player || player.socketId !== socketId) return;
    player.socketId = null;
    player.dropTimer = setTimeout(() => this.leave(playerId), ROOM.reconnectGraceMs);
    if (this.phase === 'lobby') player.ready = false;
    player.wantsMore = false;
    this.extendIfAgreed();
    this.changed();
  }

  leave(playerId: string): void {
    const player = this.players.get(playerId);
    if (!player) return;
    this.clearDropTimer(player);
    this.clearRespawn(player);
    this.players.delete(playerId);

    if (this.players.size === 0) {
      this.setPhase('lobby');
      this.hooks.onEmpty(this);
      return;
    }
    if (this.hostId === playerId) {
      const rest = [...this.players.values()];
      this.hostId = (rest.find((p) => p.socketId) ?? rest[0]!).id;
    }
    if (this.phase === 'lobby') this.startIfReady();
    else if (!this.hasRivals()) {
      if (this.phase === 'prep') this.backToLobby();
      else if (this.phase === 'playing') this.setPhase('ended');
    }
    this.extendIfAgreed();
    this.changed();
  }

  setReady(playerId: string, ready: boolean): void {
    if (this.phase !== 'lobby' && this.phase !== 'prep') throw new GameError('WRONG_PHASE');
    const player = this.players.get(playerId);
    if (!player) throw new GameError('NOT_IN_ROOM');
    if (player.ready === ready) return;
    player.ready = ready;
    if (this.phase === 'lobby') this.startIfReady();
    else this.rushIfSettled();
    this.changed();
  }

  setTeam(playerId: string, team: Team): void {
    if (this.phase !== 'lobby' || this.mode !== 'teams') throw new GameError('WRONG_PHASE');
    const player = this.players.get(playerId);
    if (!player) throw new GameError('NOT_IN_ROOM');
    if (player.team === team) return;
    if (this.teamCount(team) >= TEAM_SIZE) throw new GameError('TEAM_FULL');
    player.team = team;
    this.startIfReady();
    this.changed();
  }

  setMode(playerId: string, mode: GameMode): void {
    this.requireHost(playerId);
    if (this.phase !== 'lobby') throw new GameError('WRONG_PHASE');
    if (this.mode === mode) return;
    if (this.players.size > MODES[mode].maxPlayers) throw new GameError('TOO_MANY_PLAYERS');
    this.mode = mode;
    // Takımlar her mod değişiminde sırayla, sağlı sollu dağıtılır.
    [...this.players.values()].forEach((p, i) => (p.team = TEAMS[i % 2]!));
    // Kurallar değişti; herkes yeni modu görüp yeniden onaylamalı.
    this.clearReady();
    this.changed();
  }

  setStartMoney(playerId: string, amount: number): void {
    this.requireHost(playerId);
    if (this.phase !== 'lobby') throw new GameError('WRONG_PHASE');
    if (this.startMoney === amount) return;
    this.startMoney = amount;
    this.resetWallets();
    this.clearReady();
    this.changed();
  }

  /** Yeni ana silah eskisinin yerini alır; eskisinin parası tam olarak geri verilir. */
  buy(playerId: string, item: ShopItem): void {
    const player = this.shopper(playerId);
    if (item === 'medkit') {
      if (player.medkits >= MEDKIT.max) throw new GameError('INVALID_INPUT');
      this.pay(player, MEDKIT.price);
      player.medkits++;
    } else {
      if (player.owned.includes(item)) throw new GameError('INVALID_INPUT');
      const previous = player.owned.find(isMain);
      this.pay(player, WEAPONS[item].price - (previous ? WEAPONS[previous].price : 0));
      this.setMain(player, item);
    }
    this.changed();
  }

  sell(playerId: string, item: ShopItem): void {
    const player = this.shopper(playerId);
    if (item === 'medkit') {
      if (!player.medkits) throw new GameError('NOT_OWNED');
      player.medkits--;
      player.money += MEDKIT.price;
    } else {
      if (!isMain(item) || !player.owned.includes(item)) throw new GameError('NOT_OWNED');
      player.money += WEAPONS[item].price;
      this.setMain(player, null);
    }
    this.changed();
  }

  /** Sağlık kitini kullanır; can zaten o kadarsa kit harcanmaz. */
  heal(playerId: string): void {
    const player = this.players.get(playerId);
    if (!player) throw new GameError('NOT_IN_ROOM');
    if (this.phase !== 'playing' || player.respawnAt !== null) throw new GameError('WRONG_PHASE');
    if (!player.medkits) throw new GameError('NOT_OWNED');
    if (player.hp >= MEDKIT.healTo) throw new GameError('INVALID_INPUT');
    player.medkits--;
    player.hp = MEDKIT.healTo;
    this.changed();
  }

  setColor(playerId: string, color: Hsv, legs: Hsv | null = null): void {
    if (this.phase !== 'lobby') throw new GameError('WRONG_PHASE');
    const player = this.players.get(playerId);
    // Tanıtılan oyuncu bu arada odadan çıkmış olabilir.
    if (!player) throw new GameError('INVALID_INPUT');
    player.color = color;
    player.legs = legs;
    this.startIfReady();
    this.changed();
  }

  /**
   * Atışı işler. Görüntü telefonda kaldığından isabetin kendisi doğrulanamaz;
   * faz, can, mermi, şarjör ve atış hızı burada denetlenir.
   */
  fire(playerId: string, hit: HitClaim | null): void {
    const shooter = this.players.get(playerId);
    if (!shooter) throw new GameError('NOT_IN_ROOM');
    if (this.phase !== 'playing' || shooter.respawnAt !== null) throw new GameError('WRONG_PHASE');

    const now = Date.now();
    const { weapon } = shooter;
    const spec = WEAPONS[weapon];
    if (shooter.reloadEndsAt !== null && !this.settleReload(shooter)) throw new GameError('WRONG_PHASE');
    if (shooter.ammo[weapon] === 0) throw new GameError('NO_AMMO');
    // Paketler toplu gelebilir: kısa süreli yığılmaya izin verilir, ortalama hız aşılamaz.
    if (now < shooter.nextShotAt - GAME.latencySlackMs) throw new GameError('WRONG_PHASE');
    shooter.nextShotAt = Math.max(shooter.nextShotAt, now) + spec.fireCooldownMs;
    shooter.ammo[weapon]--;

    if (hit) this.applyHit(shooter, hit);
  }

  reload(playerId: string): void {
    const player = this.players.get(playerId);
    if (!player) throw new GameError('NOT_IN_ROOM');
    if (this.phase !== 'playing' || player.respawnAt !== null) throw new GameError('WRONG_PHASE');
    player.reloadEndsAt ??= Date.now() + WEAPONS[player.weapon].reloadMs;
  }

  /** Yarım kalan şarjör değişimi iptal olur; yeni silah hemen ateş edemez. */
  setWeapon(playerId: string, weapon: WeaponId): void {
    const player = this.players.get(playerId);
    if (!player) throw new GameError('NOT_IN_ROOM');
    if (!player.owned.includes(weapon)) throw new GameError('NOT_OWNED');
    if (player.weapon === weapon) return;
    this.settleReload(player);
    player.reloadEndsAt = null;
    player.weapon = weapon;
    player.nextShotAt = Math.max(player.nextShotAt, Date.now() + GAME.switchMs);
    this.changed();
  }

  /** Son dakikada süre uzatma oyu verir veya geri alır. */
  voteExtend(playerId: string, want: boolean): void {
    const player = this.players.get(playerId);
    if (!player) throw new GameError('NOT_IN_ROOM');
    const opensAt = (this.phaseEndsAt ?? Infinity) - GAME.extendWindowMs - GAME.latencySlackMs;
    if (this.phase !== 'playing' || Date.now() < opensAt) throw new GameError('WRONG_PHASE');
    if (player.wantsMore === want) return;
    player.wantsMore = want;
    this.extendIfAgreed();
    this.changed();
  }

  /** Maç sonu ekranından lobiye dönüş. */
  reset(playerId: string): void {
    this.requireHost(playerId);
    if (this.phase !== 'ended') throw new GameError('WRONG_PHASE');
    for (const p of this.players.values()) {
      // Maç içinde harcanan kazanç sonraki maça ikinci kez verilmez.
      p.bonus = Math.min(p.earned, p.money);
      p.earned = 0;
    }
    this.backToLobby();
    this.changed();
  }

  snapshot(): RoomState {
    return {
      code: this.code,
      mode: this.mode,
      phase: this.phase,
      startMoney: this.startMoney,
      hostId: this.hostId,
      // Alanlar tek tek seçilir ki token ve socketId dışarı sızmasın.
      players: [...this.players.values()].map((p) => ({
        id: p.id,
        name: p.name,
        ready: p.ready,
        connected: p.socketId !== null,
        hp: p.hp,
        kills: p.kills,
        deaths: p.deaths,
        respawnAt: p.respawnAt,
        team: p.team,
        color: p.color,
        legs: p.legs,
        weapon: p.weapon,
        owned: [...p.owned],
        medkits: p.medkits,
        wantsMore: p.wantsMore,
        money: p.money,
      })),
      phaseEndsAt: this.phaseEndsAt,
      serverNow: Date.now(),
    };
  }

  private teamCount(team: Team): number {
    return [...this.players.values()].filter((p) => p.team === team).length;
  }

  private smallerTeam(): Team {
    return this.teamCount('b') < this.teamCount('a') ? 'b' : 'a';
  }

  /** Karşı karşıya gelecek en az iki taraf var mı? */
  private hasRivals(): boolean {
    if (this.mode === 'teams') return TEAMS.every((t) => this.teamCount(t) > 0);
    return this.players.size >= 2;
  }

  private startIfReady(): void {
    const players = [...this.players.values()];
    const enough = players.length >= MODES[this.mode].minPlayers && this.hasRivals();
    if (!enough || !players.every((p) => p.ready && p.socketId !== null)) return;
    // Hedefin kim olduğu renkten anlaşılır; tanıtma olmadan yoldan geçen biri de rakip sayılırdı.
    if (!players.every((p) => p.color)) return;
    this.resetWallets();
    this.clearReady();
    this.setPhase('prep', GAME.prepMs, () => this.startMatch());
  }

  /** Herkes yerleştiyse kalan hazırlık süresini kısaltır. */
  private rushIfSettled(): void {
    const present = [...this.players.values()].filter((p) => p.socketId !== null);
    const left = (this.phaseEndsAt ?? 0) - Date.now();
    if (left <= GAME.prepRushMs || !present.every((p) => p.ready)) return;
    this.setPhase('prep', GAME.prepRushMs, () => this.startMatch());
  }

  private backToLobby(): void {
    this.clearReady();
    this.resetWallets();
    this.setPhase('lobby');
  }

  private startMatch(): void {
    for (const p of this.players.values()) {
      this.revive(p);
      p.nextShotAt = 0;
      p.kills = 0;
      p.deaths = 0;
      p.earned = 0;
    }
    this.setPhase('playing', GAME.matchMs, this.endMatch);
    this.changed();
  }

  private readonly endMatch = (): void => {
    this.setPhase('ended');
    this.changed();
  };

  private extendIfAgreed(): void {
    if (this.phase !== 'playing' || this.phaseEndsAt === null) return;
    const present = [...this.players.values()].filter((p) => p.socketId !== null);
    const votes = present.filter((p) => p.wantsMore).length;
    if (votes < votesNeeded(present.length)) return;
    // setPhase bekleyen yeniden doğmaları silerdi; yalnızca bitiş zamanlayıcısı yenilenir.
    this.phaseEndsAt += GAME.extendMs;
    if (this.phaseTimer) clearTimeout(this.phaseTimer);
    this.phaseTimer = setTimeout(this.endMatch, this.phaseEndsAt - Date.now());
    this.clearVotes();
  }

  private clearVotes(): void {
    for (const p of this.players.values()) p.wantsMore = false;
  }

  private applyHit(shooter: Player, { targetId, zone }: HitClaim): void {
    const target = this.players.get(targetId);
    // Hedef bu arada elenmiş veya bağlantısı kopmuş olabilir; mermi boşa gider.
    if (!target || target === shooter || target.respawnAt !== null || !target.socketId) return;
    if (this.mode === 'teams' && target.team === shooter.team) return;
    target.hp = Math.max(0, target.hp - WEAPONS[shooter.weapon].damage[zone]);
    if (target.hp === 0) {
      shooter.kills++;
      target.deaths++;
      this.earn(shooter, ECONOMY.kill);
      this.earn(target, ECONOMY.death);
      target.respawnAt = Date.now() + GAME.respawnMs;
      target.respawnTimer = setTimeout(() => {
        this.revive(target);
        this.changed();
      }, GAME.respawnMs);
      this.hooks.onKill(this, {
        killerId: shooter.id,
        killer: shooter.name,
        victimId: target.id,
        victim: target.name,
        headshot: zone === 'head',
      });
    }
    this.changed();
  }

  /** Mağaza hazırlıkta herkese, maçta yalnızca yeniden doğmayı bekleyene açıktır. */
  private shopper(playerId: string): Player {
    const player = this.players.get(playerId);
    if (!player) throw new GameError('NOT_IN_ROOM');
    const waiting = this.phase === 'playing' && player.respawnAt !== null;
    if (this.phase !== 'prep' && !waiting) throw new GameError('WRONG_PHASE');
    return player;
  }

  private pay(player: Player, amount: number): void {
    if (amount > player.money) throw new GameError('NOT_ENOUGH_MONEY');
    player.money -= amount;
  }

  private setMain(player: Player, main: WeaponId | null): void {
    player.owned = main ? [main, DEFAULT_WEAPON] : [DEFAULT_WEAPON];
    if (!player.owned.includes(player.weapon)) player.weapon = DEFAULT_WEAPON;
  }

  private earn(player: Player, amount: number): void {
    player.money += amount;
    player.earned += amount;
  }

  /** Süresi dolan şarjör değişimini tamamlar; tamamladıysa true döner. */
  private settleReload(player: Player): boolean {
    const done = player.reloadEndsAt !== null && Date.now() >= player.reloadEndsAt - GAME.latencySlackMs;
    if (done) {
      player.ammo[player.weapon] = WEAPONS[player.weapon].magazineSize;
      player.reloadEndsAt = null;
    }
    return done;
  }

  private revive(player: Player): void {
    this.clearRespawn(player);
    player.hp = GAME.maxHp;
    player.ammo = fullAmmo();
    player.reloadEndsAt = null;
  }

  private clearRespawn(player: Player): void {
    if (player.respawnTimer) clearTimeout(player.respawnTimer);
    player.respawnTimer = null;
    player.respawnAt = null;
  }

  private setPhase(phase: RoomPhase, durationMs?: number, onEnd?: () => void): void {
    if (this.phaseTimer) clearTimeout(this.phaseTimer);
    for (const p of this.players.values()) this.clearRespawn(p);
    this.clearVotes();
    this.phase = phase;
    this.phaseEndsAt = durationMs === undefined ? null : Date.now() + durationMs;
    this.phaseTimer = durationMs === undefined || !onEnd ? null : setTimeout(onEnd, durationMs);
  }

  private resetWallets(): void {
    for (const p of this.players.values()) {
      p.money = this.startMoney + p.bonus;
      p.owned = [DEFAULT_WEAPON];
      p.medkits = 0;
      p.weapon = DEFAULT_WEAPON;
    }
  }

  private clearReady(): void {
    for (const p of this.players.values()) p.ready = false;
  }

  private clearDropTimer(player: Player): void {
    if (player.dropTimer) clearTimeout(player.dropTimer);
    player.dropTimer = null;
  }

  private requireHost(playerId: string): void {
    if (playerId !== this.hostId) throw new GameError('NOT_HOST');
  }

  private changed(): void {
    this.hooks.onChange(this);
  }
}
