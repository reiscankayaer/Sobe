import type { WeaponId } from '@lasertag/shared';

const SHAPES: Record<WeaponId, string> = {
  pistol: 'M9 6h30v7H28l-2 3h-4l-3 8h-9l3-11h-4z',
  double: 'M1 9h27v5h6l12 5v5L31 18h-3l-2 3h-3l1-3h-6l-3-3H1z',
  smg: 'M4 10h6V7h4v2h22V7h3v3h2v4h4v2h-9v-1h-6v3h-3v8h-6v-8h-3l-2-3h-6v-2H4z',
  pump: 'M1 8h30l5 3 11 3v7l-13-4-2 5h-5l1-6h-4v-1H22v2H9v-2H3v-3H1z',
  ak: 'M1 9h5V6h2v3h7V7h7v1h12l3 3 10 1v7l-12-3h-3l1 6h-5l-1-6h-3c0 4-2 7-6 9l-4-2c3-2 5-4 5-7h-5v-2H1z',
  rifle: 'M1 11h7V8h2v2h9V5h7v4h9v2h4v-1h8v8h-5l-3-3h-5l2 8h-5l-2-7h-3l-2 8h-5l2-8h-6v-2H1z',
  dp12: 'M1 7h26V4h5v3h13l2 14h-4l-3-6h-8l2 8h-5l-1-6h-9l-1 7h-4l1-7H4v-3H1z',
  scar: 'M1 11h7V8h12V4h8v4h8v2h11v10h-7l-3-4h-4l2 7h-5l-2-7h-4l-2 9h-5l2-9h-6v-3H1z',
  sniper: 'M1 9h11V7h3V4h12v3h2v2h18v8H34l-4-3h-3l1 6h-4l-1-5h-7v4h-5v-4l-3-3H1z',
  heavy: 'M0 8h5v1h11V8h2V4h14v4h3v3h12v3h-2v7h-2v-4h-9l-2-2h-2l1 7h-4l-1-5h-2v5h-9v-6h-4v-3H0z',
};

export function WeaponIcon({ weapon, className = '' }: { weapon: WeaponId; className?: string }) {
  return (
    <svg viewBox="0 0 48 28" className={className} fill="currentColor" aria-hidden>
      <path d={SHAPES[weapon]} />
    </svg>
  );
}
