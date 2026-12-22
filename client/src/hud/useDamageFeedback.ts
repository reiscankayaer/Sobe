import { useEffect, useRef, useState, type RefObject } from 'react';
import { play } from '../audio/audio.ts';

/** Can azalınca ses, titreşim ve ekran sarsıntısı verir. Dönen sayı kırmızı parlamayı tetikler. */
export function useDamageFeedback(hp: number, stage: RefObject<HTMLElement | null>): number {
  const previous = useRef(hp);
  const [hits, setHits] = useState(0);

  useEffect(() => {
    const lost = previous.current - hp;
    previous.current = hp;
    if (lost <= 0) return;
    setHits((n) => n + 1);
    play('hurt');
    navigator.vibrate?.([90, 40, 60]);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const force = lost >= 40 ? 14 : 8;
    stage.current?.animate(
      // Hafif büyütme, kayan sahnenin kenarında sayfa zemininin görünmesini önler.
      [0, 1, -0.8, 0.5, -0.3, 0].map((k, i) => ({
        transform: `translate(${k * force}px, ${(i % 2 ? -k : k) * force * 0.6}px) scale(${k ? 1.06 : 1})`,
      })),
      { duration: 260 },
    );
  }, [hp, stage]);

  return hits;
}
