import { randomInt } from 'node:crypto';
import { ROOM, type GameMode } from '@lasertag/shared';
import { GameError } from './errors.ts';
import { Room, type RoomHooks } from './room.ts';

const CODE_SPACE = 10 ** ROOM.codeLength;

export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private readonly hooks: Omit<RoomHooks, 'onEmpty'>;

  constructor(hooks: Omit<RoomHooks, 'onEmpty'>) {
    this.hooks = hooks;
  }

  create(mode: GameMode): Room {
    const room = new Room(this.freeCode(), mode, {
      ...this.hooks,
      onEmpty: (r) => this.rooms.delete(r.code),
    });
    this.rooms.set(room.code, room);
    return room;
  }

  get(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  get size(): number {
    return this.rooms.size;
  }

  private freeCode(): string {
    // Rastgele bir noktadan başlayıp ilk boş koda ilerler; alan doluysa sonsuza dek dönmez.
    const start = randomInt(CODE_SPACE);
    for (let i = 0; i < CODE_SPACE; i++) {
      const code = String((start + i) % CODE_SPACE).padStart(ROOM.codeLength, '0');
      if (!this.rooms.has(code)) return code;
    }
    throw new GameError('SERVER_FULL');
  }
}
