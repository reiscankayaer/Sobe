import { useEffect, useRef, useState } from 'react';
import { GAME, votesNeeded, type RoomState } from '@lasertag/shared';
import { play } from '../audio/audio.ts';
import { actions } from '../net/game.ts';

const NOTICE_MS = 3_000;
const MINUTES = GAME.extendMs / 60_000;

interface Props {
  room: RoomState;
  playerId: string;
  online: boolean;
  /** Maçın bitmesine kalan saniye. */
  remaining: number;
}

/** Son dakikada çıkan süre uzatma oyu; süre uzayınca kısa bir bildirime döner. */
export function ExtendVote({ room, playerId, online, remaining }: Props) {
  const previousEnd = useRef(room.phaseEndsAt);
  const [extended, setExtended] = useState(false);

  useEffect(() => {
    const before = previousEnd.current;
    previousEnd.current = room.phaseEndsAt;
    if (before === null || room.phaseEndsAt === null || room.phaseEndsAt <= before) return;
    play('start');
    setExtended(true);
    const timer = setTimeout(() => setExtended(false), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [room.phaseEndsAt]);

  if (extended) {
    return (
      <p role="status" className="w-fit rounded bg-brass px-3 text-lg leading-10 font-bold text-coal">
        Süre {MINUTES} dakika uzadı
      </p>
    );
  }
  if (remaining === 0 || remaining > GAME.extendWindowMs / 1000) return null;

  const present = room.players.filter((p) => p.connected);
  const votes = present.filter((p) => p.wantsMore).length;
  const mine = room.players.some((p) => p.id === playerId && p.wantsMore);
  return (
    <button
      type="button"
      aria-pressed={mine}
      disabled={!online}
      onClick={() => void actions.voteExtend(!mine)}
      className="pointer-events-auto flex h-11 w-fit touch-manipulation items-center gap-3 rounded border-2 border-brass bg-coal/80 px-3 text-lg font-bold text-white aria-pressed:bg-brass aria-pressed:text-coal"
    >
      +{MINUTES} dakika
      <span className="tabular-nums">
        {votes}/{votesNeeded(present.length)} oy
      </span>
    </button>
  );
}
