import { ECONOMY } from '@lasertag/shared';
import { formatMoney } from './money.ts';

interface Props {
  value: number;
  onChange: (amount: number) => void;
  disabled?: boolean;
}

export function StartMoneyPicker({ value, onChange, disabled }: Props) {
  return (
    <div role="group" aria-label="Başlangıç parası" className="flex items-center gap-3">
      <span className="text-lg leading-tight font-semibold">Başlangıç parası</span>
      <div className="grid flex-1 grid-cols-3 border border-fog/35 bg-coal/60">
        {ECONOMY.startMoney.map((amount) => (
          <button
            key={amount}
            type="button"
            aria-pressed={amount === value}
            disabled={disabled}
            onClick={() => onChange(amount)}
            className="min-h-11 text-lg font-bold tabular-nums text-fog/80 aria-pressed:bg-linear-to-b aria-pressed:from-[#66727d] aria-pressed:to-[#46515b] aria-pressed:text-white"
          >
            {formatMoney(amount)}
          </button>
        ))}
      </div>
    </div>
  );
}
