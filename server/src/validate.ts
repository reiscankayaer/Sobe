import {
  ECONOMY,
  HIT_ZONES,
  MODES,
  ROOM,
  TEAMS,
  WEAPONS,
  type GameMode,
  type HitClaim,
  type HitZone,
  type Hsv,
  type ShopItem,
  type Team,
  type WeaponId,
} from '@lasertag/shared';
import { GameError } from './errors.ts';

// Ağdan gelen veri tip güvencesi taşımaz; her alan burada denetlenir.

function field(payload: unknown, key: string): unknown {
  if (typeof payload !== 'object' || payload === null) throw new GameError('INVALID_INPUT');
  return (payload as Record<string, unknown>)[key];
}

export function readName(payload: unknown): string {
  const value = field(payload, 'name');
  if (typeof value !== 'string') throw new GameError('INVALID_INPUT');
  const name = value
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!name || name.length > ROOM.nameMaxLength) throw new GameError('INVALID_INPUT');
  return name;
}

export function readCode(payload: unknown): string {
  const value = field(payload, 'code');
  if (typeof value !== 'string' || !/^\d{4}$/.test(value)) throw new GameError('INVALID_INPUT');
  return value;
}

export function readMode(payload: unknown): GameMode {
  const value = field(payload, 'mode');
  if (typeof value !== 'string' || !Object.hasOwn(MODES, value)) throw new GameError('INVALID_INPUT');
  return value as GameMode;
}

export function readWeapon(payload: unknown): WeaponId {
  const value = field(payload, 'weapon');
  if (typeof value !== 'string' || !Object.hasOwn(WEAPONS, value)) throw new GameError('INVALID_INPUT');
  return value as WeaponId;
}

export function readStartMoney(payload: unknown): number {
  const value = field(payload, 'startMoney');
  const allowed = ECONOMY.startMoney.find((amount) => amount === value);
  if (allowed === undefined) throw new GameError('INVALID_INPUT');
  return allowed;
}

export function readItem(payload: unknown): ShopItem {
  const item = field(payload, 'item');
  return item === 'medkit' ? item : readWeapon({ weapon: item });
}

export function readTeam(payload: unknown): Team {
  const value = field(payload, 'team');
  const team = TEAMS.find((t) => t === value);
  if (!team) throw new GameError('INVALID_INPUT');
  return team;
}

export function readPlayerId(payload: unknown): string {
  const value = field(payload, 'playerId');
  if (typeof value !== 'string') throw new GameError('INVALID_INPUT');
  return value;
}

export function readToken(payload: unknown): string {
  const value = field(payload, 'token');
  if (typeof value !== 'string' || !value) throw new GameError('INVALID_INPUT');
  return value;
}

export function readReady(payload: unknown): boolean {
  const value = field(payload, 'ready');
  if (typeof value !== 'boolean') throw new GameError('INVALID_INPUT');
  return value;
}

export function readWant(payload: unknown): boolean {
  const value = field(payload, 'want');
  if (typeof value !== 'boolean') throw new GameError('INVALID_INPUT');
  return value;
}

export function readColor(payload: unknown, name: 'color' | 'legs'): Hsv {
  const color = field(payload, name);
  const read = (key: keyof Hsv, max: number) => {
    const n = field(color, key);
    if (typeof n !== 'number' || !(n >= 0 && n <= max)) throw new GameError('INVALID_INPUT');
    return n;
  };
  return { h: read('h', 360), s: read('s', 1), v: read('v', 1) };
}

/** Bacaklar görünmediyse boş gelir. */
export function readLegs(payload: unknown): Hsv | null {
  return field(payload, 'legs') == null ? null : readColor(payload, 'legs');
}

export function readHit(payload: unknown): HitClaim | null {
  const hit = field(payload, 'hit');
  if (hit === null) return null;
  const [targetId, zone] = [field(hit, 'targetId'), field(hit, 'zone')];
  if (typeof targetId !== 'string' || !HIT_ZONES.includes(zone as HitZone)) throw new GameError('INVALID_INPUT');
  return { targetId, zone: zone as HitZone };
}
