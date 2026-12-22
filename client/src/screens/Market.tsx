import { useEffect, useState, type ReactNode } from 'react';
import { isMain, MEDKIT, WEAPON_IDS, WEAPONS, type ShopItem, type WeaponId, type WeaponKind } from '@lasertag/shared';
import { play } from '../audio/audio.ts';
import { Button } from '../ui/Button.tsx';
import { Icon } from '../ui/Icon.tsx';
import { formatMoney } from '../ui/money.ts';
import { cardUrl } from '../weapon/gunImages.ts';

type Section = WeaponKind | 'health';
const SECTIONS: Record<Section, string> = {
  auto: 'Otomatik',
  sniper: 'Keskin nişancı',
  shotgun: 'Pompalı',
  pistol: 'Tabanca',
  health: 'Sağlık',
};

interface Props {
  /** Talimde null: her şey bedavadır. */
  money: number | null;
  owned: readonly WeaponId[];
  medkits: number;
  online: boolean;
  notice?: ReactNode;
  /** Alındıysa true. */
  onBuy: (item: ShopItem) => Promise<boolean>;
  onSell: (item: ShopItem) => Promise<boolean>;
  onClose: () => void;
}

/** Bölümlere ayrılmış market. Dokunulan ürün hemen alınır; parası yetmeyen kilitlidir. */
export function Market({ money, owned, medkits, online, notice, onBuy, onSell, onClose }: Props) {
  const [section, setSection] = useState<Section>('auto');
  const [busy, setBusy] = useState(false);
  const main = owned.find(isMain);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);

  async function run(action: () => Promise<boolean>) {
    setBusy(true);
    if (await action()) play('buy');
    setBusy(false);
  }

  const items: {
    id: ShopItem;
    label: string;
    price: number;
    text: string;
    has: boolean;
    budget: number;
  }[] =
    section === 'health'
      ? [
          {
            id: 'medkit',
            label: MEDKIT.label,
            price: MEDKIT.price,
            text: `Canın azalınca ${MEDKIT.healTo} yapar. Yanında bir tane taşırsın.`,
            has: medkits > 0,
            budget: money ?? Infinity,
          },
        ]
      : WEAPON_IDS.filter((id) => WEAPONS[id].kind === section).map((id) => {
          const w = WEAPONS[id];
          return {
            id,
            label: w.label,
            price: w.price,
            text: `Kafa ${w.damage.head}, gövde ${w.damage.body}, kol ve bacak ${w.damage.limb}. ${w.magazineSize} mermi.`,
            has: owned.includes(id),
            // Yeni ana silah eskisinin parasını geri verir.
            budget: (money ?? Infinity) + (main ? WEAPONS[main].price : 0),
          };
        });

  return (
    <div role="dialog" aria-modal aria-label="Market" className="fixed inset-0 z-5 bg-coal/92 text-fog">
      <div className="safe-screen mx-auto flex h-dvh max-w-5xl flex-col gap-3">
        <header className="flex items-center gap-4">
          <h2 className="flex items-center gap-2 font-display text-3xl font-extrabold text-white uppercase">
            <Icon name="cart" className="size-8 text-brass" />
            Market
          </h2>
          <p className="font-display text-3xl font-extrabold text-brass tabular-nums">
            {money === null ? 'Talimde bedava' : formatMoney(money)}
          </p>
          <div className="flex-1 truncate text-right text-lg font-semibold">{notice}</div>
          <Button variant="steel" onClick={onClose}>
            Kapat
          </Button>
        </header>
        <div className="flex min-h-0 flex-1 gap-3 portrait:flex-col">
          <div
            role="group"
            aria-label="Bölümler"
            className="flex shrink-0 gap-1 overflow-auto landscape:w-44 landscape:flex-col"
          >
            {(Object.keys(SECTIONS) as Section[]).map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === section}
                onClick={() => setSection(id)}
                className="min-h-11 shrink-0 border-l-4 border-transparent bg-steel/45 px-3 text-left text-xl leading-tight font-bold whitespace-nowrap aria-pressed:border-brass aria-pressed:bg-steel aria-pressed:text-white landscape:flex-1 landscape:max-h-16"
              >
                {SECTIONS[id]}
              </button>
            ))}
          </div>
          <ul className="grid min-h-0 flex-1 auto-rows-max grid-cols-2 gap-3 overflow-y-auto overscroll-contain">
            {items.map(({ id, label, price, text, has, budget }) => {
              const locked = !has && price > budget;
              const fixed = id === 'pistol';
              return (
                <li key={id}>
                  <button
                    type="button"
                    disabled={locked || fixed || busy || !online}
                    aria-pressed={fixed ? undefined : has}
                    onClick={() => void run(() => (has ? onSell(id) : onBuy(id)))}
                    className="bracketed relative grid w-full touch-manipulation px-3 pt-1 pb-2 text-left aria-pressed:[--c:var(--color-brass)]"
                  >
                    <span
                      className={`grid h-[clamp(3.2rem,21dvh,9rem)] grid-rows-[100%] place-items-center ${locked ? 'opacity-35' : ''}`}
                    >
                      {id === 'medkit' ? (
                        <Icon name="medkit" className="h-full text-[#ff8fae]" />
                      ) : (
                        <img src={cardUrl(id)} alt="" className="size-full object-contain" />
                      )}
                    </span>
                    {locked && (
                      <Icon name="lock" className="absolute top-[11dvh] left-1/2 size-10 -translate-1/2 text-white" />
                    )}
                    <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <span className="text-xl font-bold text-white">{label}</span>
                      <span className="font-display text-2xl font-extrabold text-brass tabular-nums">
                        {price ? formatMoney(price) : 'Bedava'}
                      </span>
                    </span>
                    <span className="leading-snug font-semibold">{text}</span>
                    <span
                      className={`mt-1.5 py-1 text-center text-lg leading-tight font-bold ${
                        fixed || locked ? 'text-fog/85' : has ? 'bg-brass text-coal' : 'bg-steel text-white'
                      }`}
                    >
                      {fixed
                        ? 'Hep yanında'
                        : has
                          ? 'Alındı, geri ver'
                          : locked
                            ? `${formatMoney(price - budget)} eksik`
                            : 'Satın al'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
