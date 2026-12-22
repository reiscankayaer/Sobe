import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GAME } from '@lasertag/shared';
import { Room } from '../src/room.ts';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function playing(names: string[]) {
  const room = new Room('1234', names.length > 2 ? 'multi' : 'duel', {
    onChange: () => {},
    onKill: () => {},
    onEmpty: () => {},
  });
  const players = names.map((n) => room.join(n, `s-${n}`));
  for (const p of players) room.setColor(p.id, { h: 0, s: 1, v: 1 });
  for (const p of players) room.setReady(p.id, true);
  vi.advanceTimersByTime(GAME.prepMs);
  return { room, players };
}
const toLastMinute = () => vi.advanceTimersByTime(GAME.matchMs - GAME.extendWindowMs);

it("1v1'de iki oy da gerekir; süre uzar ve maç yeni sürede biter", () => {
  const { room, players } = playing(['Ada', 'Can']);
  const [ada, can] = [players[0]!, players[1]!];
  expect(() => room.voteExtend(ada.id, true)).toThrow('WRONG_PHASE');
  toLastMinute();
  const end = room.snapshot().phaseEndsAt!;
  room.voteExtend(ada.id, true);
  room.voteExtend(ada.id, true);
  expect(room.snapshot().phaseEndsAt).toBe(end);
  room.voteExtend(can.id, true);
  expect(room.snapshot().phaseEndsAt).toBe(end + GAME.extendMs);
  expect(room.snapshot().players.some((p) => p.wantsMore)).toBe(false);

  vi.advanceTimersByTime(GAME.extendWindowMs + GAME.extendMs - 1);
  expect(room.phase).toBe('playing');
  vi.advanceTimersByTime(1);
  expect(room.phase).toBe('ended');
});

it('oy geri alınabilir ve yetersiz oyla maç zamanında biter', () => {
  const { room, players } = playing(['Ada', 'Can']);
  toLastMinute();
  room.voteExtend(players[0]!.id, true);
  room.voteExtend(players[0]!.id, false);
  room.voteExtend(players[1]!.id, true);
  vi.advanceTimersByTime(GAME.extendWindowMs);
  expect(room.phase).toBe('ended');
});

it('çoklu modda yarıdan fazlası yeter; kopan oyuncu sayılmaz', () => {
  const { room, players } = playing(['Ada', 'Can', 'Ece', 'Efe']);
  toLastMinute();
  const end = room.snapshot().phaseEndsAt!;
  room.voteExtend(players[0]!.id, true);
  room.voteExtend(players[1]!.id, true);
  expect(room.snapshot().phaseEndsAt).toBe(end);
  room.disconnect(players[3]!.id, 's-Efe');
  expect(room.snapshot().phaseEndsAt).toBe(end + GAME.extendMs);
});
