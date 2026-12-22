import { useEffect, useRef, useState } from 'react';
import { colorDistance, type Hsv } from '@lasertag/shared';
import { play } from '../audio/audio.ts';
import { Button } from '../ui/Button.tsx';
import { CameraVideo } from '../ui/CameraVideo.tsx';
import { Crosshair } from '../ui/Crosshair.tsx';
import { EyeStatus } from '../ui/EyeStatus.tsx';
import { centerColor, clothingColor, legColors } from '../vision/clothing.ts';
import { useEye } from '../vision/eye.ts';
import { useAimLoop } from '../vision/useAimLoop.ts';

const SAMPLE_MS = 100;
const SAMPLES = 15;
/** Okumaların çoğu birbirine bu kadar yakın olmalı; yoksa kadrajda birden çok şey vardır. */
const STEADY = 0.2;
/** Pantolon rengi en az bu kadar okumada görünmelidir. */
const LEG_SAMPLES = 8;
const RING = 2 * Math.PI * 46;

/** Ötekilere en yakın okuma; tek tük hatalı okumalar sonucu kaydırmaz. */
function typical(colors: Hsv[]): { color: Hsv; spread: number } {
  const scored = colors.map((color) => {
    const distances = colors.map((c) => colorDistance(c, color)).sort((a, b) => a - b);
    return { color, spread: distances[Math.floor(distances.length * 0.7)]! };
  });
  return scored.reduce((best, s) => (s.spread < best.spread ? s : best));
}

interface Props {
  name: string;
  /** `legs`: pantolon rengi; bacaklar görünmediyse null. */
  onDone: (color: Hsv, legs: Hsv | null) => void;
  onCancel: () => void;
}

/** Maçtan önce bir oyuncuyu kameraya tanıtır: nişangâh üstünde tutulurken kıyafet rengi okunur. */
export function Introduce({ name, onDone, onCancel }: Props) {
  const eye = useEye();
  const video = useRef<HTMLVideoElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const { zone, lock } = useAimLoop(video, overlay, eye.status === 'ready' ? eye.pose : null, true, 1, 1);
  const [progress, setProgress] = useState(0);
  /** Kişi algılanamıyorsa oyuncu kameraya yaklaşır, renk kare merkezinden okunur. */
  const [byHand, setByHand] = useState(false);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    let colors: Hsv[] = [];
    let legs: Hsv[] = [];
    const timer = setInterval(() => {
      const box = lock.current?.box;
      const v = video.current;
      const color = v && (byHand ? centerColor(v) : box?.body && clothingColor(v, box.body));
      if (color) colors.push(color);
      else colors.pop();
      if (color && box && !byHand && !box.covered) legs.push(...legColors(v, box));
      setProgress(colors.length / SAMPLES);
      if (colors.length < SAMPLES) return;
      const result = typical(colors);
      if (result.spread > STEADY) {
        colors = [];
        legs = [];
        return;
      }
      clearInterval(timer);
      play('kill');
      const trousers = legs.length >= LEG_SAMPLES ? typical(legs) : null;
      done.current(result.color, trousers && trousers.spread <= STEADY ? trousers.color : null);
    }, SAMPLE_MS);
    return () => clearInterval(timer);
  }, [lock, byHand]);

  return (
    <main className="fixed inset-0 z-5 overflow-hidden bg-black text-white select-none">
      <CameraVideo video={video} stream={eye.status === 'ready' ? eye.stream : null} />
      <canvas ref={overlay} className="pointer-events-none absolute inset-0 size-full object-cover" />
      {eye.status === 'ready' && (
        <>
          <svg
            viewBox="0 0 100 100"
            aria-hidden
            className="absolute top-1/2 left-1/2 size-44 -translate-1/2 -rotate-90"
          >
            <circle cx="50" cy="50" r="46" fill="none" stroke="white" strokeOpacity=".5" strokeWidth="3" />
            <circle
              cx="50"
              cy="50"
              r="46"
              fill="none"
              strokeWidth="6"
              className="stroke-brass"
              strokeDasharray={RING}
              strokeDashoffset={RING * (1 - progress)}
            />
          </svg>
          <Crosshair locked={zone !== null} />
        </>
      )}
      <EyeStatus />
      <div className="safe-screen pointer-events-none absolute inset-0 flex flex-col items-center justify-between *:pointer-events-auto">
        <p role="status" className="rounded bg-coal/85 px-4 py-2 text-center text-lg font-semibold">
          {byHand
            ? `${name} yaklaşsın, halkayı kıyafetiyle doldur.`
            : zone
              ? `${name} tanınıyor, sabit tut…`
              : `${name} boydan görünsün, nişangâhı gövdesine tut.`}
        </p>
        <div className="flex gap-2">
          {!byHand && (
            <Button variant="steel" className="bg-coal/85!" onClick={() => setByHand(true)}>
              Algılamıyor, yakından oku
            </Button>
          )}
          <Button variant="steel" className="bg-coal/85!" onClick={onCancel}>
            Vazgeç
          </Button>
        </div>
      </div>
    </main>
  );
}
