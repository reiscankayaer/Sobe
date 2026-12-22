import type { GameMode } from '@lasertag/shared';

const OPTIONS: {
  mode: GameMode;
  label: string;
  hint: string;
  shape: string;
}[] = [
  {
    mode: 'duel',
    label: '1v1',
    hint: '2 kişi',
    shape: '[clip-path:polygon(0_0,100%_0,calc(100%-1rem)_100%,0_100%)]',
  },
  {
    mode: 'teams',
    label: 'Takım',
    hint: "4v4'e kadar",
    shape: '-mx-2 [clip-path:polygon(1rem_0,100%_0,calc(100%-1rem)_100%,0_100%)]',
  },
  {
    mode: 'multi',
    label: 'Herkes tek',
    hint: '3–8 kişi',
    shape: '[clip-path:polygon(1rem_0,100%_0,100%_100%,0_100%)]',
  },
];
export const modeLabel = (mode: GameMode) => OPTIONS.find((o) => o.mode === mode)!.label;

interface Props {
  value: GameMode;
  onChange: (mode: GameMode) => void;
  disabled?: boolean;
}

/** Eğik kesimli üç seçenek; seçilen çelik parlaklığında yanar. */
export function ModePicker({ value, onChange, disabled }: Props) {
  return (
    <div role="group" aria-label="Oyun modu" className="grid grid-cols-3 border border-fog/35 bg-coal/60">
      {OPTIONS.map((o) => (
        <button
          key={o.mode}
          type="button"
          aria-pressed={value === o.mode}
          disabled={disabled}
          onClick={() => onChange(o.mode)}
          className={`grid min-h-11 content-center text-center text-lg leading-tight font-bold whitespace-nowrap transition-colors ${o.shape} ${
            value === o.mode ? 'bg-linear-to-b from-[#66727d] to-[#46515b] text-white' : 'text-fog/80'
          }`}
        >
          {o.label}
          <span className="text-sm leading-none font-semibold opacity-80">{o.hint}</span>
        </button>
      ))}
    </div>
  );
}
