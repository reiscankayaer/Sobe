import { existsSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import express from 'express';
import { Server, type Socket } from 'socket.io';
import type { Ack, ClientToServerEvents, ServerToClientEvents, Session } from '@lasertag/shared';
import { GameError } from './errors.ts';
import type { Player, Room } from './room.ts';
import { RoomManager } from './roomManager.ts';
import {
  readCode,
  readColor,
  readHit,
  readItem,
  readLegs,
  readMode,
  readName,
  readPlayerId,
  readReady,
  readStartMoney,
  readTeam,
  readToken,
  readWant,
  readWeapon,
} from './validate.ts';

interface SocketData {
  seat?: { room: Room; playerId: string };
}
type NoEvents = Record<string, never>;
type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents, NoEvents, SocketData>;

const CLIENT_DIST = fileURLToPath(new URL('../../client/dist', import.meta.url));

export function createApp() {
  const app = express();
  const http = createServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents, NoEvents, SocketData>(http, {
    // Yalnızca küçük JSON mesajları beklenir; görüntü gönderilemesin diye sınır düşük.
    maxHttpBufferSize: 16 * 1024,
    pingInterval: 10_000,
    pingTimeout: 8_000,
  });
  const rooms = new RoomManager({
    onChange: (room) => io.to(room.code).emit('room:state', room.snapshot()),
    onKill: (room, kill) => io.to(room.code).emit('game:kill', kill),
  });

  app.get('/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });
  if (existsSync(CLIENT_DIST)) {
    const packed = new Set(readdirSync(`${CLIENT_DIST}/assets`).filter((f) => f.endsWith('.br')));
    // Algılama motoru 14 MB; sıkıştırılınca 4 MB'ın altına iner. Tarayıcı destekliyorsa derlemede hazırlanan
    // kopya gider, yoksa istek anında sıkıştırılır (küçük sunucuda yavaştır).
    app.use('/assets', (req, res, next) => {
      // Algılama işçisi sayfanın CSP'sini almaz; görüntüyü gören kod dışarı bağlanamasın.
      if (/worker/.test(req.path)) res.set('Content-Security-Policy', "connect-src 'self'");
      const name = basename(req.path);
      if (!packed.has(`${name}.br`)) return next();
      res.vary('Accept-Encoding');
      if (!req.acceptsEncodings('br')) return next();
      res.type(extname(name)).set('Content-Encoding', 'br');
      req.url = `/${name}.br`;
      next();
    });
    app.use(
      compression({
        filter: (_req, res) => /wasm|javascript|css|html|svg|json/.test(String(res.getHeader('Content-Type'))),
      }),
    );
    // Dosya adları içerik özeti taşır, bu yüzden süresiz önbelleğe alınabilir.
    app.use('/assets', express.static(`${CLIENT_DIST}/assets`, { immutable: true, maxAge: '1y' }));
    app.use(express.static(CLIENT_DIST));
  }

  io.on('connection', (socket) => {
    socket.on('room:create', (p, ack) =>
      respond(ack, () => {
        const name = readName(p);
        const mode = readMode(p);
        leaveSeat(socket);
        const room = rooms.create(mode);
        return seat(socket, room, room.join(name, socket.id));
      }),
    );

    socket.on('room:join', (p, ack) =>
      respond(ack, () => {
        const name = readName(p);
        const room = rooms.get(readCode(p));
        if (!room) throw new GameError('ROOM_NOT_FOUND');
        // Zaten bu odadaysa çıkıp girmek, tek kişilik odayı silip boşta bırakırdı.
        if (socket.data.seat?.room === room) throw new GameError('INVALID_INPUT');
        leaveSeat(socket);
        return seat(socket, room, room.join(name, socket.id));
      }),
    );

    socket.on('room:rejoin', (p, ack) =>
      respond(ack, () => {
        const token = readToken(p);
        const room = rooms.get(readCode(p));
        if (!room) throw new GameError('SESSION_EXPIRED');
        const current = socket.data.seat;
        if (current && room.players.get(current.playerId)?.token !== token) leaveSeat(socket);
        const { player, replaced } = room.rejoin(token, socket.id);
        if (replaced) io.in(replaced).disconnectSockets(true);
        return seat(socket, room, player);
      }),
    );

    socket.on('room:leave', (_p, ack) =>
      respond(ack, () => {
        leaveSeat(socket);
        return null;
      }),
    );

    socket.on('room:ready', (p, ack) =>
      respond(ack, () => {
        const { room, playerId } = requireSeat(socket);
        room.setReady(playerId, readReady(p));
        return null;
      }),
    );

    socket.on('room:mode', (p, ack) =>
      respond(ack, () => {
        const { room, playerId } = requireSeat(socket);
        room.setMode(playerId, readMode(p));
        return null;
      }),
    );

    socket.on('room:money', (p, ack) =>
      respond(ack, () => {
        const { room, playerId } = requireSeat(socket);
        room.setStartMoney(playerId, readStartMoney(p));
        return null;
      }),
    );

    socket.on('room:color', (p, ack) =>
      respond(ack, () => {
        const { room } = requireSeat(socket);
        room.setColor(readPlayerId(p), readColor(p, 'color'), readLegs(p));
        return null;
      }),
    );

    socket.on('game:fire', (p, ack) =>
      respond(ack, () => {
        const { room, playerId } = requireSeat(socket);
        room.fire(playerId, readHit(p));
        return null;
      }),
    );

    socket.on('game:reload', (_p, ack) =>
      respond(ack, () => {
        const { room, playerId } = requireSeat(socket);
        room.reload(playerId);
        return null;
      }),
    );

    socket.on('game:buy', (p, ack) =>
      respond(ack, () => {
        const { room, playerId } = requireSeat(socket);
        room.buy(playerId, readItem(p));
        return null;
      }),
    );

    socket.on('game:sell', (p, ack) =>
      respond(ack, () => {
        const { room, playerId } = requireSeat(socket);
        room.sell(playerId, readItem(p));
        return null;
      }),
    );

    socket.on('game:heal', (_p, ack) =>
      respond(ack, () => {
        const { room, playerId } = requireSeat(socket);
        room.heal(playerId);
        return null;
      }),
    );

    socket.on('room:team', (p, ack) =>
      respond(ack, () => {
        const { room, playerId } = requireSeat(socket);
        room.setTeam(playerId, readTeam(p));
        return null;
      }),
    );

    socket.on('game:extend', (p, ack) =>
      respond(ack, () => {
        const { room, playerId } = requireSeat(socket);
        room.voteExtend(playerId, readWant(p));
        return null;
      }),
    );

    socket.on('game:weapon', (p, ack) =>
      respond(ack, () => {
        const { room, playerId } = requireSeat(socket);
        room.setWeapon(playerId, readWeapon(p));
        return null;
      }),
    );

    socket.on('room:reset', (_p, ack) =>
      respond(ack, () => {
        const { room, playerId } = requireSeat(socket);
        room.reset(playerId);
        return null;
      }),
    );

    socket.on('disconnect', () => {
      const s = socket.data.seat;
      if (s) s.room.disconnect(s.playerId, socket.id);
    });
  });

  return { http, io, rooms };
}

function seat(socket: GameSocket, room: Room, player: Player): Session {
  socket.data.seat = { room, playerId: player.id };
  void socket.join(room.code);
  return { playerId: player.id, token: player.token, room: room.snapshot() };
}

function leaveSeat(socket: GameSocket): void {
  const s = socket.data.seat;
  if (!s) return;
  delete socket.data.seat;
  void socket.leave(s.room.code);
  s.room.leave(s.playerId);
}

function requireSeat(socket: GameSocket) {
  const s = socket.data.seat;
  if (!s || !s.room.players.has(s.playerId)) throw new GameError('NOT_IN_ROOM');
  return s;
}

/** İşleyiciyi çalıştırır; hata sunucuyu düşürmek yerine istemciye kod olarak döner. */
function respond<T>(ack: Ack<T> | undefined, run: () => T): void {
  const reply: Ack<T> = typeof ack === 'function' ? ack : () => {};
  try {
    reply({ ok: true, data: run() });
  } catch (err) {
    if (err instanceof GameError) return reply({ ok: false, error: err.code });
    console.error(err);
    reply({ ok: false, error: 'INTERNAL' });
  }
}
