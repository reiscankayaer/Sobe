import { useEffect, useRef } from 'react';
import { MEDKIT, WEAPONS, type WeaponId } from '@lasertag/shared';
import { Icon } from '../ui/Icon.tsx';
import { WeaponIcon } from '../ui/WeaponIcon.tsx';

const ROUND = 'grid place-items-center rounded-full select-none touch-none [-webkit-touch-callout:none]';
const SMALL = `${ROUND} relative size-15 border-2 border-white/35 bg-coal/75 text-white active:bg-coal disabled:text-white/35`;

/** Dokunma pointerdown'da işlenir ki gecikme olmasın; click yalnızca klavye ve ekran okuyucu içindir (detail 0). */
const press = (action: () => void) => ({
  onPointerDown: (e: React.PointerEvent) => {
    if (e.button === 0) action();
  },
  onClick: (e: React.MouseEvent) => {
    if (e.detail === 0) action();
  },
  onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
});

interface FireProps {
  weapon: WeaponId;
  disabled?: boolean;
  onFire: () => void;
  /** Ateş düğmesine basıldı veya bırakıldı. */
  onTrigger: (held: boolean) => void;
}

export function FireButton({ weapon, disabled, onFire, onTrigger }: FireProps) {
  const { auto } = WEAPONS[weapon];
  const fireRef = useRef(onFire);
  const triggerRef = useRef(onTrigger);
  useEffect(() => {
    fireRef.current = onFire;
    triggerRef.current = onTrigger;
  });

  // Seri atış: parmak basılı kaldıkça her karede denenir, hızı şarjör kuralları sınırlar.
  const holding = useRef(0);
  const release = () => {
    cancelAnimationFrame(holding.current);
    holding.current = 0;
    triggerRef.current(false);
  };
  useEffect(() => release, [weapon]);
  const hold = () => {
    release();
    onTrigger(true);
    onFire();
    if (!auto) return;
    const again = () => {
      holding.current = requestAnimationFrame(again);
      fireRef.current();
    };
    holding.current = requestAnimationFrame(again);
  };

  return (
    <button
      type="button"
      aria-label="Ateş et"
      disabled={disabled}
      {...press(hold)}
      onClick={(e) => {
        if (e.detail === 0) onFire();
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={release}
      className={`${ROUND} size-26 border-4 border-white bg-danger/85 text-white active:scale-94 active:bg-danger disabled:opacity-45`}
    >
      <Icon name="fire" className="size-13" />
    </button>
  );
}

export function ReloadButton({
  busy,
  empty,
  disabled,
  onReload,
}: {
  busy: boolean;
  empty: boolean;
  disabled?: boolean;
  onReload: () => void;
}) {
  return (
    <button
      type="button"
      aria-label="Şarjör değiştir"
      disabled={disabled}
      {...press(onReload)}
      className={`${SMALL} ${empty && !busy ? 'ring-4 ring-danger' : ''}`}
    >
      <Icon name="reload" className={`size-8 ${busy ? 'animate-spin' : ''}`} />
    </button>
  );
}

export function ScopeButton({ on, disabled, onToggle }: { on: boolean; disabled?: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-label="Dürbün"
      aria-pressed={on}
      disabled={disabled}
      {...press(onToggle)}
      className={`${SMALL} aria-pressed:bg-brass aria-pressed:text-coal`}
    >
      <Icon name="scope" className="size-9" />
    </button>
  );
}

/** Can `healTo` değerinin altındayken kullanılabilir; o zaman yeşil yanar. */
export function MedkitButton({ count, usable, onUse }: { count: number; usable: boolean; onUse: () => void }) {
  return (
    <button
      type="button"
      aria-label={`${MEDKIT.label}, canı ${MEDKIT.healTo} yapar`}
      disabled={!usable}
      {...press(onUse)}
      className={`${SMALL} ${usable ? 'border-white bg-[#1f9d57]!' : ''}`}
    >
      <Icon name="medkit" className="size-9" />
      <span className="absolute -right-1 -bottom-1 min-w-6 rounded bg-white px-1 text-center font-display text-lg leading-6 font-extrabold text-coal tabular-nums">
        {count}
      </span>
    </button>
  );
}

interface SlotsProps {
  held: WeaponId;
  owned: readonly WeaponId[];
  ammo: number;
  onSelect: (id: WeaponId) => void;
}

/** Yan yana iki silah; eldekinde kalan mermi yazar. */
export function WeaponSlots({ held, owned, ammo, onSelect }: SlotsProps) {
  return (
    <div role="group" aria-label="Silahlar" className="flex gap-2">
      {owned.map((id) => {
        const { label, magazineSize } = WEAPONS[id];
        const active = id === held;
        return (
          <button
            key={id}
            type="button"
            aria-label={label}
            aria-pressed={active}
            onClick={() => onSelect(id)}
            className="grid h-14 w-32 touch-manipulation grid-cols-[1fr_auto] items-center gap-x-1 rounded border-2 border-white/25 bg-coal/70 px-2 text-white/75 aria-pressed:border-brass aria-pressed:bg-coal/85 aria-pressed:text-white"
          >
            <WeaponIcon weapon={id} className="w-13" />
            {active && (
              <span
                aria-label={`Mermi: ${ammo} / ${magazineSize}`}
                className="font-display leading-none font-extrabold tabular-nums"
              >
                <span className={`text-3xl ${ammo <= magazineSize / 4 ? 'text-[#ff6a55]' : ''}`}>{ammo}</span>
                <span className="text-sm">/{magazineSize}</span>
              </span>
            )}
            <span className="col-span-2 truncate text-left text-sm leading-none font-bold">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
