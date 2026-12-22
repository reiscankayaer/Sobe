import type { Hsv } from './color.ts';
import type { GameMode, Team } from './config.ts';
import type { HitZone, ShopItem, WeaponId } from './weapons.ts';

export type RoomPhase = 'lobby' | 'prep' | 'playing' | 'ended';

export interface PlayerState {
  id: string;
  name: string;
  ready: boolean;
  connected: boolean;
  hp: number;
  kills: number;
  deaths: number;
  /** Elenen oyuncunun döneceği an (sunucu saati); oyundaysa null. */
  respawnAt: number | null;
  team: Team;
  /** Oyuncuyu tanıtan kıyafet rengi; lobide bir başkasının kamerasıyla okunur. */
  color: Hsv | null;
  /** Pantolon rengi; tanıtırken bacaklar görünmediyse null. */
  legs: Hsv | null;
  weapon: WeaponId;
  /** En çok iki silah: varsa ana silah, sonra tabanca. */
  owned: WeaponId[];
  medkits: number;
  /** Sürenin uzamasına oy verdi. */
  wantsMore: boolean;
  money: number;
}

/** Odanın herkese açık tam görüntüsü. Her değişiklikte tüm odaya yayınlanır. */
export interface RoomState {
  code: string;
  mode: GameMode;
  phase: RoomPhase;
  startMoney: number;
  hostId: string;
  players: PlayerState[];
  /** prep ve playing için fazın biteceği an (sunucu saati, epoch ms). */
  phaseEndsAt: number | null;
  /** Yayın anındaki sunucu saati; istemci saat farkını bununla düzeltir. */
  serverNow: number;
}

export type ErrorCode =
  | 'INVALID_INPUT'
  | 'NAME_TAKEN'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'MATCH_RUNNING'
  | 'SESSION_EXPIRED'
  | 'NOT_IN_ROOM'
  | 'NOT_HOST'
  | 'WRONG_PHASE'
  | 'TOO_MANY_PLAYERS'
  | 'TEAM_FULL'
  | 'NO_AMMO'
  | 'NOT_OWNED'
  | 'NOT_ENOUGH_MONEY'
  | 'SERVER_FULL'
  | 'INTERNAL';

export type Result<T = null> = { ok: true; data: T } | { ok: false; error: ErrorCode };
export type Ack<T = null> = (result: Result<T>) => void;

/** `token` gizlidir: yalnızca sahibine döner ve yeniden bağlanmak için kullanılır. */
export interface Session {
  playerId: string;
  token: string;
  room: RoomState;
}

/** İstemcinin gördüğü isabet. Hasarı, canı ve skoru sunucu belirler. */
export interface HitClaim {
  targetId: string;
  zone: HitZone;
}

export interface KillEvent {
  killerId: string;
  killer: string;
  victimId: string;
  victim: string;
  headshot: boolean;
}

export interface ClientToServerEvents {
  'room:create': (p: { name: string; mode: GameMode }, ack: Ack<Session>) => void;
  'room:join': (p: { name: string; code: string }, ack: Ack<Session>) => void;
  'room:rejoin': (p: { code: string; token: string }, ack: Ack<Session>) => void;
  'room:leave': (p: Record<string, never>, ack: Ack) => void;
  'room:ready': (p: { ready: boolean }, ack: Ack) => void;
  'room:mode': (p: { mode: GameMode }, ack: Ack) => void;
  'room:money': (p: { startMoney: number }, ack: Ack) => void;
  'room:team': (p: { team: Team }, ack: Ack) => void;
  /** Lobide bir oyuncuyu kıyafet rengiyle tanıtır. */
  'room:color': (p: { playerId: string; color: Hsv; legs: Hsv | null }, ack: Ack) => void;
  /** Her atışta gönderilir; ıskada `hit` null olur, mermi yine düşer. */
  'game:fire': (p: { hit: HitClaim | null }, ack: Ack) => void;
  'game:reload': (p: Record<string, never>, ack: Ack) => void;
  /** Hazırlıkta veya maçta yeniden doğmayı beklerken. Yeni ana silah, eskisini tam fiyatına geri verir. */
  'game:buy': (p: { item: ShopItem }, ack: Ack) => void;
  'game:sell': (p: { item: ShopItem }, ack: Ack) => void;
  'game:heal': (p: Record<string, never>, ack: Ack) => void;
  'game:extend': (p: { want: boolean }, ack: Ack) => void;
  'game:weapon': (p: { weapon: WeaponId }, ack: Ack) => void;
  'room:reset': (p: Record<string, never>, ack: Ack) => void;
}

export interface ServerToClientEvents {
  'room:state': (room: RoomState) => void;
  'game:kill': (kill: KillEvent) => void;
}
