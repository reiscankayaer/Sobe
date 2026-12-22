import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { io as connect, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, Result, RoomState, ServerToClientEvents } from '@lasertag/shared';
import { createApp } from '../src/app.ts';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;
let app: ReturnType<typeof createApp>;
let clients: Client[];

beforeEach(async () => {
  app = createApp();
  clients = [];
  await new Promise<void>((r) => app.http.listen(0, r));
});
afterEach(async () => {
  clients.forEach((c) => c.disconnect());
  await app.io.close();
});

async function client(): Promise<Client> {
  const { port } = app.http.address() as AddressInfo;
  const c: Client = connect(`http://localhost:${port}`, { forceNew: true, reconnection: false });
  clients.push(c);
  await new Promise<void>((r) => c.on('connect', r));
  return c;
}
function data<T>(r: Result<T>): T {
  if (!r.ok) throw new Error(r.error);
  return r.data;
}
function until(c: Client, match: (s: RoomState) => boolean) {
  return new Promise<RoomState>((resolve) => {
    const on = (s: RoomState) => {
      if (!match(s)) return;
      c.off('room:state', on);
      resolve(s);
    };
    c.on('room:state', on);
  });
}

it('iki istemci aynı odada buluşur ve hazırlığı birlikte görür', async () => {
  const [a, b] = [await client(), await client()];
  const host = data(await a.emitWithAck('room:create', { name: 'Ada', mode: 'duel' }));
  const joined = until(a, (s) => s.players.length === 2);
  data(await b.emitWithAck('room:join', { name: 'Can', code: host.room.code }));
  expect(JSON.stringify(await joined)).not.toContain(host.token);

  const { players } = await joined;
  for (const { id: playerId } of players)
    data(await a.emitWithAck('room:color', { playerId, color: { h: 0, s: 1, v: 1 }, legs: null }));
  const both = Promise.all([a, b].map((c) => until(c, (s) => s.phase === 'prep')));
  await a.emitWithAck('room:ready', { ready: true });
  await b.emitWithAck('room:ready', { ready: true });
  expect((await both).every((s) => s.phaseEndsAt! > s.serverNow)).toBe(true);
});

it('kopan istemci token ile koltuğuna döner', async () => {
  const [a, b] = [await client(), await client()];
  const host = data(await a.emitWithAck('room:create', { name: 'Ada', mode: 'duel' }));
  data(await b.emitWithAck('room:join', { name: 'Can', code: host.room.code }));
  const gone = until(b, (s) => s.players.some((p) => !p.connected));
  a.disconnect();
  await gone;
  const again = await client();
  const back = data(await again.emitWithAck('room:rejoin', { code: host.room.code, token: host.token }));
  expect(back.playerId).toBe(host.playerId);
  expect(back.room.players.every((p) => p.connected)).toBe(true);
});

it('bozuk veri ve eksik ack sunucuyu düşürmez', async () => {
  const c = await client();
  // Tip dışı veri gönderebilmek için.
  const raw = c as unknown as { emit: (e: string, ...a: unknown[]) => void };
  raw.emit('room:create');
  raw.emit('room:create', null);
  raw.emit('room:join', { name: {}, code: 5 });
  expect(await c.emitWithAck('room:join', { name: 'Ada', code: '12ab' })).toEqual({
    ok: false,
    error: 'INVALID_INPUT',
  });
  expect(await c.emitWithAck('room:join', { name: 'Ada', code: '0000' })).toEqual({
    ok: false,
    error: 'ROOM_NOT_FOUND',
  });
  expect(await c.emitWithAck('room:ready', { ready: true })).toEqual({
    ok: false,
    error: 'NOT_IN_ROOM',
  });
});
