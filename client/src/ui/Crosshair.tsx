import { useSettings, type CrosshairStyle } from '../settings.ts';

const LOCKED = '#ff2020';
const QUARTERS = [0, 90, 180, 270];

function Shape({ style, locked }: { style: CrosshairStyle; locked: boolean }) {
  const gap = locked ? 9 : 14;
  if (style === 'dot') return locked ? <circle r="8" fill="none" /> : null;
  if (style === 'ring') return <circle r={gap + 5} fill="none" />;
  return QUARTERS.map((deg) =>
    style === 'cross' ? (
      <path key={deg} transform={`rotate(${deg})`} d={`M${gap} 0h13`} />
    ) : (
      <path key={deg} transform={`rotate(${deg})`} d={`M${gap + 6} ${gap - 3}v9h-9`} fill="none" />
    ),
  );
}

/** Nişangâhın kendisi; ayarlardaki örnek de bunu kullanır. */
export function CrosshairMark({
  style,
  color,
  locked = false,
}: {
  style: CrosshairStyle;
  color: string;
  locked?: boolean;
}) {
  // Kilit rengi, seçilen kırmızıyla karışmasın.
  const shown = locked ? (color === LOCKED ? '#ffffff' : LOCKED) : color;
  return (
    <svg
      viewBox="-40 -40 80 80"
      aria-hidden
      className="size-full drop-shadow-[0_0_2px_rgb(0_0_0/0.9)]"
      style={{ color: shown }}
    >
      <circle r={style === 'dot' ? 3.2 : 2} fill="currentColor" />
      <g className="crosshair-lines" stroke="currentColor" strokeWidth="3">
        <Shape style={style} locked={locked} />
      </g>
    </svg>
  );
}

/** Ekranın tam merkezindeki nişangâh. Hedef kilitlenince renk değiştirir ve daralır. */
export function Crosshair({ locked }: { locked: boolean }) {
  const { style, color, size } = useSettings().crosshair;
  return (
    <div className="pointer-events-none absolute top-1/2 left-1/2 size-28 -translate-1/2" style={{ scale: size }}>
      <CrosshairMark style={style} color={color} locked={locked} />
    </div>
  );
}
