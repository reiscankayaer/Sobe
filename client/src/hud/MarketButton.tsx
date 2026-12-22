import { useEffect, useRef, useState } from 'react';
import { Icon } from '../ui/Icon.tsx';
import { formatMoney } from '../ui/money.ts';

/** Sepetli market düğmesi. Para değişince fark kısa süre yanında belirir. */
export function MarketButton({ money, onOpen }: { money: number; onOpen: () => void }) {
  const previous = useRef(money);
  const [change, setChange] = useState({ id: 0, amount: 0 });

  useEffect(() => {
    const amount = money - previous.current;
    previous.current = money;
    if (amount) setChange((c) => ({ id: c.id + 1, amount }));
  }, [money]);

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={`Market, paran ${formatMoney(money)}`}
        onClick={onOpen}
        className="pointer-events-auto flex h-12 touch-manipulation items-center gap-2 rounded bg-brass px-4 text-xl font-bold text-coal active:bg-[#c47812]"
      >
        <Icon name="cart" className="size-7" />
        Market
        <span className="font-display text-2xl font-extrabold tabular-nums">{formatMoney(money)}</span>
      </button>
      {change.id > 0 && (
        <span
          key={change.id}
          aria-hidden
          className={`money-change pointer-events-none absolute top-full right-2 font-display text-2xl font-extrabold tabular-nums ${
            change.amount > 0 ? 'text-brass' : 'text-white'
          }`}
        >
          {change.amount > 0 ? '+' : '−'}
          {formatMoney(Math.abs(change.amount))}
        </span>
      )}
    </div>
  );
}
