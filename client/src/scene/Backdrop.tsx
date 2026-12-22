import { useEffect, useRef } from 'react';
import hero from '../assets/hero.webp';
import { runParticles } from './particles.ts';

/** Askerin kaba dış hattı: hareketli halkalar onun arkasında kalsın diye maskelenir. */
const SOLDIER =
  '1290,330 1280,200 1340,105 1440,90 1535,135 1565,250 1570,340 1680,390 1745,520 1790,700 1740,800 1725,1125 1215,1125 1285,860 1130,700 1125,600 1225,430 1350,380';

/** Menülerin arkasındaki canlı sahne. `dim` içerik yoğun ekranlarda sahneyi karartır. */
export function Backdrop({ dim = false }: { dim?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => runParticles(canvas.current!, matchMedia('(prefers-reduced-motion: reduce)').matches), []);

  return (
    <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden bg-coal">
      <div className="scene">
        <img src={hero} alt="" className="absolute inset-0 size-full" />
        <div className="scene-glow" />
        <svg viewBox="0 0 2000 1125" className="absolute inset-0 size-full mix-blend-screen" fill="none">
          <defs>
            <mask id="behind-soldier">
              <rect width="2000" height="1125" fill="white" />
              <polygon points={SOLDIER} fill="black" />
            </mask>
            <linearGradient id="laser" gradientUnits="userSpaceOnUse" x1="1640" y1="716" x2="2000" y2="1046">
              <stop stopColor="#ffd9a0" />
              <stop offset="1" stopColor="#ff8a2a" stopOpacity="0" />
            </linearGradient>
          </defs>
          <g mask="url(#behind-soldier)" stroke="#ffa23c">
            <g className="ring">
              <circle cx="1447" cy="565" r="440" strokeWidth="5" strokeDasharray="190 270 60 401" />
            </g>
            <g className="ring ring-back">
              <circle cx="1447" cy="565" r="468" strokeWidth="14" strokeDasharray="3 21.5" opacity=".7" />
            </g>
            <g className="ring ring-fast">
              <circle cx="1447" cy="565" r="360" strokeWidth="9" strokeDasharray="120 1011" />
            </g>
            <circle className="ping" cx="1447" cy="565" r="440" strokeWidth="3" />
          </g>
          <path className="laser" d="M1640 716 2000 1046" stroke="url(#laser)" strokeWidth="7" />
        </svg>
      </div>
      <canvas ref={canvas} className="absolute inset-0 size-full" />
      <div className={dim ? 'absolute inset-0 bg-coal/70' : 'scene-shade'} />
    </div>
  );
}
