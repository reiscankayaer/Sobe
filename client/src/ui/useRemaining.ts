import { useEffect, useState } from 'react';
import { serverNow } from '../net/game.ts';

/** Sunucu saatindeki bir ana kalan saniye (yukarı yuvarlanmış). */
export function useRemaining(endsAt: number | null): number {
  const read = () => (endsAt === null ? 0 : Math.max(0, Math.ceil((endsAt - serverNow()) / 1000)));
  const [, tick] = useState(0);
  useEffect(() => {
    if (endsAt === null) return;
    const id = setInterval(() => tick((n) => n + 1), 200);
    return () => clearInterval(id);
  }, [endsAt]);
  return read();
}
