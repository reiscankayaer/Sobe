import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GAME, ROOM, WEAPONS, type GameMode } from '@lasertag/shared';
import { Room } from '../src/room.ts';

const onEmpty = vi.fn();
const onKill = vi.fn();
const RED = { h: 0, s: 0.9, v: 0.8 };

function setup(mode: GameMode, names: string[]) {
  const room = new Room('1234', mode, { onChange: () => {}, onKill, onEmpty });
  const players = names.map((n) => room.join(n, `s-${n}`));
  if (mode === 'duel') players.forEach((p) => room.setColor(p.id, RED));
  return { room, players };
}
function playing(mode: GameMode, names: string[]) {
  const s = setup(mode, names);
  s.players.forEach((p) => s.room.setColor(p.id, RED));
  s.players.forEach((p) => s.room.setReady(p.id, true));
  vi.advanceTimersByTime(GAME.prepMs);
  return s;
}

beforeEach(() => {
  vi.useFakeTimers();
  onEmpty.mockClear();
  onKill.mockClear();
});
afterEach(() => vi.useRealTimers());

describe('Room', () => {
  it('1v1 de herkes tanıtılmadan başlamaz', () => {
    const room = new Room('1234', 'duel', { onChange: () => {}, onKill, onEmpty });
    const [ada, can] = [room.join('Ada', 's1'), room.join('Can', 's2')];
    room.setColor(ada.id, RED);
    [ada, can].forEach((p) => room.setReady(p.id, true));
    expect(room.phase).toBe('lobby');
    room.setColor(can.id, RED, RED);
    expect(room.phase).toBe('prep');
  });

  it('herkes hazır olunca geri sayar, oynatır ve süre dolunca bitirir', () => {
    const { room, players } = setup('duel', ['Ada', 'Can']);
    room.setReady(players[0]!.id, true);
    expect(room.phase).toBe('lobby');
    room.setReady(players[1]!.id, true);
    expect(room.phase).toBe('prep');
    vi.advanceTimersByTime(GAME.prepMs);
    expect(room.phase).toBe('playing');
    vi.advanceTimersByTime(GAME.matchMs - 1);
    expect(room.phase).toBe('playing');
    vi.advanceTimersByTime(1);
    expect(room.phase).toBe('ended');
    expect(() => room.reset(players[1]!.id)).toThrow('NOT_HOST');
    room.reset(players[0]!.id);
    expect(room.phase).toBe('lobby');
    expect(room.snapshot().players.some((p) => p.ready)).toBe(false);
  });

  it('herkes yerleşince hazırlık kısalır; oyuncu ayrılırsa lobiye dönülür', () => {
    const { room, players } = setup('duel', ['Ada', 'Can']);
    const ready = () => players.forEach((p) => room.setReady(p.id, true));
    ready();
    expect(players.some((p) => p.ready)).toBe(false);
    ready();
    vi.advanceTimersByTime(GAME.prepRushMs);
    expect(room.phase).toBe('playing');

    const other = setup('duel', ['Ada', 'Can']);
    other.players.forEach((p) => other.room.setReady(p.id, true));
    other.room.buy(other.players[0]!.id, 'medkit');
    other.room.leave(other.players[1]!.id);
    expect(other.room.phase).toBe('lobby');
    expect(other.players[0]).toMatchObject({ medkits: 0, ready: false });
    vi.advanceTimersByTime(GAME.prepMs);
    expect(other.room.phase).toBe('lobby');
  });

  it('çoklu mod üç oyuncu ve herkes tanıtılmadan başlamaz', () => {
    const { room, players } = setup('multi', ['Ada', 'Can']);
    players.forEach((p) => room.setReady(p.id, true));
    const ece = room.join('Ece', 's-Ece');
    room.setReady(ece.id, true);
    players.forEach((p) => room.setColor(p.id, RED));
    expect(room.phase).toBe('lobby');
    room.setColor(ece.id, RED);
    expect(room.phase).toBe('prep');
  });

  it('takımlar dengeli dağılır, yer değiştirilir ve boş takımla başlanmaz', () => {
    const { room, players } = setup('teams', ['A', 'B', 'C', 'D', 'E']);
    expect(players.map((p) => p.team)).toEqual(['a', 'b', 'a', 'b', 'a']);
    room.setTeam(players[1]!.id, 'a');
    expect(() => room.setTeam(players[3]!.id, 'a')).toThrow('TEAM_FULL');
    expect(room.join('F', 'f').team).toBe('b');

    const two = setup('teams', ['A', 'B']);
    two.room.setTeam(two.players[1]!.id, 'a');
    two.players.forEach((p) => two.room.setColor(p.id, RED));
    two.players.forEach((p) => two.room.setReady(p.id, true));
    expect(two.room.phase).toBe('lobby');
    two.room.setTeam(two.players[1]!.id, 'b');
    expect(two.room.phase).toBe('prep');
  });

  it('kapasite, isim ve faz kurallarını uygular', () => {
    const { room } = setup('duel', ['Işık']);
    expect(() => room.join('ışık', 'x')).toThrow('NAME_TAKEN');
    room.join('Can', 'y');
    expect(() => room.join('Ece', 'z')).toThrow('ROOM_FULL');
    const running = playing('multi', ['A', 'B', 'C']);
    expect(() => running.room.join('D', 'x')).toThrow('MATCH_RUNNING');
  });

  it('modu yalnızca host değiştirir ve fazla oyuncuyla 1v1 seçilemez', () => {
    const { room, players } = setup('multi', ['A', 'B', 'C']);
    expect(() => room.setMode(players[1]!.id, 'duel')).toThrow('NOT_HOST');
    expect(() => room.setMode(players[0]!.id, 'duel')).toThrow('TOO_MANY_PLAYERS');
  });

  it('kopan oyuncu süre içinde aynı kimlikle döner', () => {
    const { room, players } = playing('duel', ['Ada', 'Can']);
    room.disconnect(players[1]!.id, 's-Can');
    expect(room.snapshot().players[1]!.connected).toBe(false);
    vi.advanceTimersByTime(ROOM.reconnectGraceMs - 1);
    expect(room.rejoin(players[1]!.token, 'yeni').player.id).toBe(players[1]!.id);
    vi.advanceTimersByTime(ROOM.reconnectGraceMs);
    expect(room.players.size).toBe(2);
    expect(room.phase).toBe('playing');
    // Eski soketin geç gelen kopma olayı yeni bağlantıyı etkilemez.
    room.disconnect(players[1]!.id, 's-Can');
    expect(room.snapshot().players[1]!.connected).toBe(true);
  });

  it('dönmeyen oyuncu çıkarılır, tek kişi kalınca maç biter, host devredilir', () => {
    const { room, players } = playing('duel', ['Ada', 'Can']);
    room.disconnect(players[0]!.id, 's-Ada');
    vi.advanceTimersByTime(ROOM.reconnectGraceMs);
    expect(room.phase).toBe('ended');
    expect(room.hostId).toBe(players[1]!.id);
    room.leave(players[1]!.id);
    expect(onEmpty).toHaveBeenCalledOnce();
  });
});

describe('Atış ve hasar', () => {
  const step = WEAPONS.pistol.fireCooldownMs;

  it('kol ve bacak her silahta gövdeden az, kafadan da az hasar verir', () => {
    for (const { damage } of Object.values(WEAPONS)) {
      expect(damage.limb).toBeLessThan(damage.body);
      expect(damage.body).toBeLessThanOrEqual(damage.head);
    }
    const { room, players } = playing('duel', ['Ada', 'Can']);
    vi.advanceTimersByTime(step);
    room.fire(players[0]!.id, { targetId: players[1]!.id, zone: 'limb' });
    expect(players[1]!.hp).toBe(88);
  });

  it('kafa 45, gövde 20 götürür; eleme skoru ve 5 sn sonra doğma', () => {
    const { room, players } = playing('duel', ['Ada', 'Can']);
    const [ada, can] = [players[0]!, players[1]!];
    const shoot = (zone: 'head' | 'body') => {
      vi.advanceTimersByTime(step);
      room.fire(ada.id, { targetId: can.id, zone });
    };
    shoot('head');
    expect(can.hp).toBe(55);
    shoot('body');
    expect(can.hp).toBe(35);
    shoot('head');
    expect(can).toMatchObject({ hp: 0, deaths: 1 });
    expect(ada.kills).toBe(1);
    expect(onKill).toHaveBeenCalledWith(
      room,
      expect.objectContaining({ killer: 'Ada', victim: 'Can', headshot: true }),
    );

    // Elenen oyuncu ateş edemez ve tekrar vurulamaz.
    expect(() => room.fire(can.id, null)).toThrow('WRONG_PHASE');
    shoot('body');
    expect(ada.kills).toBe(1);
    vi.advanceTimersByTime(GAME.respawnMs);
    expect(can).toMatchObject({ hp: 100, respawnAt: null, ammo: { pistol: 12, rifle: 30, sniper: 5 } });
  });

  it('mermi, şarjör süresi ve atış hızını denetler', () => {
    const { room, players } = playing('duel', ['Ada', 'Can']);
    const id = players[0]!.id;
    for (let i = 0; i < WEAPONS.pistol.magazineSize; i++) {
      vi.advanceTimersByTime(step);
      room.fire(id, null);
    }
    vi.advanceTimersByTime(step);
    expect(() => room.fire(id, null)).toThrow('NO_AMMO');
    room.reload(id);
    vi.advanceTimersByTime(WEAPONS.pistol.reloadMs / 2);
    expect(() => room.fire(id, null)).toThrow('WRONG_PHASE');
    vi.advanceTimersByTime(WEAPONS.pistol.reloadMs / 2);
    room.fire(id, null);

    // Aynı anda gelen paketlerin küçük bir kısmı kabul edilir, gerisi reddedilir.
    vi.advanceTimersByTime(5_000);
    let accepted = 0;
    for (let i = 0; i < 10; i++) {
      try {
        room.fire(id, null);
        accepted++;
      } catch {
        // atış hızı sınırı
      }
    }
    expect(accepted).toBe(2);
  });

  it('kendini, kopmuş oyuncuyu ve bilinmeyen hedefi vuramaz; maç bitince ateş kapanır', () => {
    const { room, players } = playing('duel', ['Ada', 'Can']);
    const [ada, can] = [players[0]!, players[1]!];
    room.disconnect(can.id, 's-Can');
    for (const targetId of [ada.id, can.id, 'yok']) {
      vi.advanceTimersByTime(step);
      room.fire(ada.id, { targetId, zone: 'head' });
    }
    expect([ada.hp, can.hp]).toEqual([100, 100]);
    room.rejoin(can.token, 'yeni');
    vi.advanceTimersByTime(GAME.matchMs);
    expect(() => room.fire(ada.id, null)).toThrow('WRONG_PHASE');
  });

  it('silahın kendi hasarını uygular; değiştirmek şarjörü doldurmaz ve kısa süre bekletir', () => {
    const { room, players } = playing('duel', ['Ada', 'Can']);
    const [ada, can] = [players[0]!, players[1]!];
    ada.owned = ['pistol', 'rifle', 'sniper'];
    room.setWeapon(ada.id, 'sniper');
    expect(() => room.fire(ada.id, null)).toThrow('WRONG_PHASE');
    vi.advanceTimersByTime(GAME.switchMs);
    room.fire(ada.id, { targetId: can.id, zone: 'body' });
    expect(can.hp).toBe(25);
    expect(ada.ammo.sniper).toBe(4);

    // Yarıda kesilen şarjör değişimi mermi vermez.
    room.reload(ada.id);
    room.setWeapon(ada.id, 'rifle');
    vi.advanceTimersByTime(5_000);
    room.setWeapon(ada.id, 'sniper');
    expect(ada.ammo.sniper).toBe(4);
  });

  it('takım arkadaşı vurulmaz; sağlık kiti canı 75 yapar ve bir kez kullanılır', () => {
    const { room, players } = playing('teams', ['A', 'B', 'C']);
    const [a, b, c] = [players[0]!, players[1]!, players[2]!];
    room.fire(a.id, { targetId: c.id, zone: 'head' });
    expect(c.hp).toBe(100);
    vi.advanceTimersByTime(step);
    b.medkits = 1;
    room.fire(a.id, { targetId: b.id, zone: 'body' });
    expect(() => room.heal(b.id)).toThrow('INVALID_INPUT');
    vi.advanceTimersByTime(step);
    room.fire(a.id, { targetId: b.id, zone: 'head' });
    expect(b.hp).toBe(35);
    room.heal(b.id);
    expect(b).toMatchObject({ hp: 75, medkits: 0 });
    expect(() => room.heal(b.id)).toThrow('NOT_OWNED');
  });

  it('otomatik tüfeğin olağan hızını kabul eder', () => {
    const { room, players } = playing('duel', ['Ada', 'Can']);
    const id = players[0]!.id;
    players[0]!.owned = ['rifle', 'pistol'];
    room.setWeapon(id, 'rifle');
    vi.advanceTimersByTime(GAME.switchMs);
    for (let i = 0; i < 30; i++) {
      room.fire(id, null);
      vi.advanceTimersByTime(WEAPONS.rifle.fireCooldownMs);
    }
    expect(players[0]!.ammo.rifle).toBe(0);
  });
});
