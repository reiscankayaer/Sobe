import { GAME } from '@lasertag/shared';

/** Can çubuğu: 75 ve üstü beyaz, altı pembe, 25'in altı kırmızı. */
export function HealthBar({ hp }: { hp: number }) {
  const tone = hp < 25 ? 'bg-danger' : hp < 75 ? 'bg-[#ff8fae]' : 'bg-white';
  return (
    <div
      role="meter"
      aria-label="Can"
      aria-valuenow={hp}
      aria-valuemin={0}
      aria-valuemax={GAME.maxHp}
      className="relative h-6 w-66 overflow-hidden rounded border-2 border-coal/80 bg-coal/70"
    >
      <div
        className={`absolute inset-0 origin-left transition-[scale,background-color] duration-200 ${tone}`}
        style={{ scale: `${hp / GAME.maxHp} 1` }}
      />
      <span className="absolute inset-0 flex items-center justify-center font-display text-lg leading-none font-extrabold text-white tabular-nums [text-shadow:0_0_3px_#000,0_0_3px_#000,0_0_5px_#000]">
        {hp}
      </span>
    </div>
  );
}
