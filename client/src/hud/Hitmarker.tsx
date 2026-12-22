import type { Zone } from '../vision/hitbox.ts';

export interface Hit {
  id: number;
  zone: Zone;
}

/** İsabette nişangâhın çevresinde kısa süre beliren çarpı. */
export function Hitmarker({ hit }: { hit: Hit | null }) {
  if (!hit) return null;
  return (
    <svg
      // Yeni kimlik animasyonu baştan başlatır.
      key={hit.id}
      viewBox="-40 -40 80 80"
      aria-hidden
      className={`hitmarker pointer-events-none absolute top-1/2 left-1/2 size-28 ${
        { head: 'text-danger', body: 'text-white', limb: 'text-ice' }[hit.zone]
      }`}
    >
      {[45, 135, 225, 315].map((deg) => (
        <line key={deg} x1="12" x2="27" transform={`rotate(${deg})`} stroke="currentColor" strokeWidth="4" />
      ))}
    </svg>
  );
}
