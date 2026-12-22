import { useSyncExternalStore } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  ErrorCode,
  GameMode,
  HitClaim,
  Hsv,
  KillEvent,
  Result,
  RoomState,
  ServerToClientEvents,
  Session,
  ShopItem,
  Team,
  WeaponId,
} from '@lasertag/shared';
import type { ClientError } from './errors.ts';

/** replaced: aynı oyuncu başka bir sekmede veya cihazda devam ediyor. */
type Connection = 'connecting' | 'online' | 'replaced';

interface GameState {
  connection: Connection;
  room: RoomState | null;
  playerId: string | null;
  error: ClientError | null;
}

const SESSION_KEY = 'sobe.session';
const ACK_TIMEOUT_MS = 5_000;

let state: GameState = {
  connection: 'connecting',
  room: null,
  playerId: null,
  error: null,
};
let clockOffset = 0;
const listeners = new Set<() => void>();

function set(patch: Partial<GameState>): void {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function useGame(): GameState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

/** Sunucu saatine göre şimdi. Telefonların saatleri farklı olabilir. */
export const serverNow = (): number => Date.now() + clockOffset;

const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io({
  reconnectionDelayMax: 2_000,
});

function applyRoom(room: RoomState): void {
  clockOffset = room.serverNow - Date.now();
  set({ room });
}

function enter(session: Session): void {
  // sessionStorage sekmeye özeldir: yenilemede korunur, iki sekme iki ayrı oyuncu olur.
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code: session.room.code, token: session.token }));
  set({ playerId: session.playerId, error: null });
  applyRoom(session.room);
}

function exit(error: ClientError | null = null): void {
  sessionStorage.removeItem(SESSION_KEY);
  set({ room: null, playerId: null, error });
}

/** Sunucudan yanıt bekler; başarısızlığı duruma yazar ve null döner. */
async function request<T>(send: () => Promise<Result<T>>): Promise<{ data: T } | null> {
  let result: Result<T>;
  try {
    result = await send();
  } catch {
    set({ error: 'TIMEOUT' });
    return null;
  }
  if (result.ok) {
    set({ error: null });
    return { data: result.data };
  }
  if (result.error === 'SESSION_EXPIRED' || result.error === 'NOT_IN_ROOM') exit(result.error);
  else set({ error: result.error });
  return null;
}

const call = () => socket.timeout(ACK_TIMEOUT_MS);

async function restoreSession(): Promise<void> {
  const saved = sessionStorage.getItem(SESSION_KEY);
  if (saved) {
    const res = await request<Session>(() => call().emitWithAck('room:rejoin', JSON.parse(saved)));
    if (res) enter(res.data);
  }
  // Koltuk geri alınmadan 'online' denmez; yoksa arayüz erken komut gönderebilir.
  if (socket.connected) set({ connection: 'online' });
}

socket.on('connect', () => void restoreSession());
socket.on('disconnect', (reason) => {
  if (reason === 'io server disconnect') {
    exit();
    set({ connection: 'replaced' });
  } else {
    set({ connection: 'connecting' });
  }
});
socket.on('room:state', (room) => {
  if (state.room?.code === room.code) applyRoom(room);
});

/** Elemeleri dinler; dönen fonksiyon dinlemeyi bırakır. */
export function onKill(listener: (kill: KillEvent) => void): () => void {
  socket.on('game:kill', listener);
  return () => socket.off('game:kill', listener);
}

/**
 * Maç içi hızlı mesaj: hata bandı göstermez. Bağlantı yokken hiç gönderilmez;
 * yoksa biriken atışlar bağlantı dönünce topluca işlenirdi.
 */
async function send(emit: () => Promise<Result>): Promise<ErrorCode | null> {
  if (state.connection !== 'online') return null;
  try {
    const result = await emit();
    return result.ok ? null : result.error;
  } catch {
    return null;
  }
}

export const actions = {
  async create(name: string, mode: GameMode) {
    const res = await request<Session>(() => call().emitWithAck('room:create', { name, mode }));
    if (res) enter(res.data);
  },
  async join(name: string, code: string) {
    const res = await request<Session>(() => call().emitWithAck('room:join', { name, code }));
    if (res) enter(res.data);
  },
  async leave() {
    if (await request(() => call().emitWithAck('room:leave', {}))) exit();
  },
  setReady: (ready: boolean) => request(() => call().emitWithAck('room:ready', { ready })),
  setMode: (mode: GameMode) => request(() => call().emitWithAck('room:mode', { mode })),
  setStartMoney: (startMoney: number) => request(() => call().emitWithAck('room:money', { startMoney })),
  /** Alındıysa true. */
  buy: async (item: ShopItem) => (await request(() => call().emitWithAck('game:buy', { item }))) !== null,
  sell: async (item: ShopItem) => (await request(() => call().emitWithAck('game:sell', { item }))) !== null,
  heal: () => send(() => call().emitWithAck('game:heal', {})),
  setTeam: (team: Team) => request(() => call().emitWithAck('room:team', { team })),
  setColor: (playerId: string, color: Hsv, legs: Hsv | null) =>
    request(() => call().emitWithAck('room:color', { playerId, color, legs })),
  fire: (hit: HitClaim | null) => send(() => call().emitWithAck('game:fire', { hit })),
  reload: () => send(() => call().emitWithAck('game:reload', {})),
  voteExtend: (want: boolean) => request(() => call().emitWithAck('game:extend', { want })),
  setWeapon: (weapon: WeaponId) => send(() => call().emitWithAck('game:weapon', { weapon })),
  backToLobby: () => request(() => call().emitWithAck('room:reset', {})),
};
