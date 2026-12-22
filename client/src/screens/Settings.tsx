import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { FireButton, MedkitButton, ReloadButton, ScopeButton, WeaponSlots } from '../hud/Controls.tsx';
import { HealthBar } from '../hud/HealthBar.tsx';
import { HudArea, SLOT, slotStyle } from '../hud/HudLayout.tsx';
import {
  COLORS,
  CROSSHAIR_STYLES,
  mirrorLayout,
  resetLayout,
  setCrosshair,
  setPlace,
  SIZE,
  SLOTS,
  useSettings,
  type CrosshairStyle,
  type LaserColor,
  type SlotId,
} from '../settings.ts';
import { Button } from '../ui/Button.tsx';
import { CrosshairMark } from '../ui/Crosshair.tsx';
import { Icon } from '../ui/Icon.tsx';

interface ButtonProps {
  className?: string;
  /** Verilirse ayarlarda oyundan çıkış düğmesi görünür. */
  onExit?: () => void;
  exitDisabled?: boolean;
}

/** Sağ üstteki dişli ve açtığı ekranlar. */
export function SettingsButton({ className = '', onExit, exitDisabled }: ButtonProps) {
  const [view, setView] = useState<'closed' | 'panel' | 'layout'>('closed');
  const close = useCallback(() => setView((v) => (v === 'layout' ? 'panel' : 'closed')), []);
  useEffect(() => {
    if (view === 'closed') return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [view, close]);

  return (
    <>
      <button
        type="button"
        aria-label="Ayarlar"
        onClick={() => setView('panel')}
        className={`pointer-events-auto grid size-11 touch-manipulation place-items-center rounded bg-coal/80 text-white active:bg-coal ${className}`}
      >
        <Icon name="gear" className="size-7" />
      </button>
      {/* Sahne sarsılınca kaymasın diye gövdeye çizilir. */}
      {view !== 'closed' &&
        createPortal(
          view === 'panel' ? (
            <Panel onClose={close} onLayout={() => setView('layout')} onExit={onExit} exitDisabled={exitDisabled} />
          ) : (
            <LayoutEditor onClose={close} />
          ),
          document.body,
        )}
    </>
  );
}

interface PanelProps extends ButtonProps {
  onClose: () => void;
  onLayout: () => void;
}

function Panel({ onClose, onLayout, onExit, exitDisabled }: PanelProps) {
  const { crosshair } = useSettings();
  return (
    <div
      role="dialog"
      aria-modal
      aria-label="Ayarlar"
      className="fixed inset-0 z-20 overflow-y-auto bg-coal/95 text-fog"
    >
      <div className="safe-screen mx-auto flex max-w-4xl flex-col gap-3">
        <header className="flex items-center justify-between gap-4">
          <h2 className="font-display text-3xl font-extrabold text-white uppercase">Ayarlar</h2>
          <Button variant="steel" onClick={onClose}>
            Kapat
          </Button>
        </header>
        <div className="grid flex-1 content-center gap-x-6 gap-y-4 landscape:grid-cols-[auto_1fr]">
          <div className="grid size-40 place-items-center justify-self-center bg-linear-to-b from-[#9fb2bd] from-50% to-[#7c705c] to-50%">
            <div className="size-28" style={{ scale: crosshair.size }}>
              <CrosshairMark style={crosshair.style} color={crosshair.color} />
            </div>
          </div>
          <div className="grid gap-3">
            <div role="group" aria-label="Nişangâh" className="grid grid-cols-4 gap-2">
              {(Object.keys(CROSSHAIR_STYLES) as CrosshairStyle[]).map((style) => (
                <button
                  key={style}
                  type="button"
                  aria-pressed={style === crosshair.style}
                  onClick={() => setCrosshair({ style })}
                  className="min-h-11 border border-fog/35 bg-coal/60 text-lg font-bold aria-pressed:border-brass aria-pressed:bg-steel aria-pressed:text-white"
                >
                  {CROSSHAIR_STYLES[style]}
                </button>
              ))}
            </div>
            <div role="group" aria-label="Lazer rengi" className="flex flex-wrap items-center gap-2">
              <span className="w-24 text-lg font-semibold">Lazer rengi</span>
              {(Object.keys(COLORS) as LaserColor[]).map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={COLORS[color]}
                  aria-pressed={color === crosshair.color}
                  onClick={() => setCrosshair({ color })}
                  className="size-11 rounded-full border-4 border-coal outline-2 outline-fog/35 aria-pressed:outline-4 aria-pressed:outline-brass"
                  style={{ background: color }}
                />
              ))}
            </div>
            <label className="flex items-center gap-2 text-lg font-semibold">
              <span className="w-24">Boyut</span>
              <SizeSlider value={crosshair.size} onChange={(size) => setCrosshair({ size })} />
            </label>
          </div>
        </div>
        <footer className="flex flex-wrap justify-between gap-2">
          <Button onClick={onLayout}>Düğmeleri yerleştir</Button>
          {onExit && (
            <Button variant="steel" disabled={exitDisabled} onClick={onExit}>
              Oyundan çık
            </Button>
          )}
        </footer>
      </div>
    </div>
  );
}

function SizeSlider({ value, onChange }: { value: number; onChange: (size: number) => void }) {
  return (
    <input
      type="range"
      aria-label="Boyut"
      min={SIZE.min}
      max={SIZE.max}
      step={0.05}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="h-11 min-w-0 flex-1 accent-brass"
    />
  );
}

const nothing = () => {};
const SAMPLES: Record<SlotId, ReactNode> = {
  fire: <FireButton weapon="pistol" onFire={nothing} onTrigger={nothing} />,
  scope: <ScopeButton on={false} onToggle={nothing} />,
  reload: <ReloadButton busy={false} empty={false} onReload={nothing} />,
  medkit: <MedkitButton count={1} usable onUse={nothing} />,
  weapons: <WeaponSlots held="rifle" owned={['rifle', 'pistol']} ammo={30} onSelect={nothing} />,
  health: <HealthBar hp={100} />,
};
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Düğmeleri parmakla sürükleyip boyutlandırma ekranı. Her değişiklik anında kaydedilir. */
function LayoutEditor({ onClose }: { onClose: () => void }) {
  const { layout } = useSettings();
  const area = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<SlotId>('fire');
  const drag = useRef<{ dx: number; dy: number } | null>(null);

  /** Düğme alanın dışına taşmaz. */
  function move(id: SlotId, el: HTMLElement, x: number, y: number) {
    const box = area.current!;
    const clamp = (value: number, item: number, room: number) => {
      const half = Math.min(50, ((item * layout[id].size) / 2 / room) * 100);
      return Math.min(100 - half, Math.max(half, value));
    };
    setPlace(id, {
      x: clamp(x, el.offsetWidth, box.clientWidth),
      y: clamp(y, el.offsetHeight, box.clientHeight),
    });
  }
  function toPercent(e: React.PointerEvent) {
    const r = area.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * 100,
      y: ((e.clientY - r.top) / r.height) * 100,
    };
  }

  return (
    <div
      role="dialog"
      aria-modal
      aria-label="Düğmeleri yerleştir"
      className="fixed inset-0 z-20 bg-[#39434b] text-fog select-none"
    >
      <HudArea area={area}>
        {(Object.keys(SLOTS) as SlotId[]).map((id) => (
          <div
            key={id}
            role="button"
            tabIndex={0}
            aria-label={`${SLOTS[id]} düğmesi`}
            aria-pressed={id === selected}
            className={`${SLOT} touch-none cursor-move rounded outline-3 outline-offset-4 outline-transparent aria-pressed:z-1 aria-pressed:outline-brass`}
            style={slotStyle(layout[id])}
            onPointerDown={(e) => {
              const p = toPercent(e);
              setSelected(id);
              drag.current = { dx: layout[id].x - p.x, dy: layout[id].y - p.y };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              const p = toPercent(e);
              move(id, e.currentTarget, p.x + drag.current.dx, p.y + drag.current.dy);
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onKeyDown={(e) => {
              const step = ARROWS[e.key];
              if (!step) return;
              e.preventDefault();
              setSelected(id);
              move(id, e.currentTarget, layout[id].x + step[0], layout[id].y + step[1]);
            }}
          >
            <div inert className="pointer-events-none">
              {SAMPLES[id]}
            </div>
          </div>
        ))}
        <p className="absolute inset-x-0 top-[38%] text-center text-lg font-semibold">
          Düğmeyi parmağınla sürükle, boyunu yukarıdan ayarla.
        </p>
        <div className="pointer-events-auto absolute inset-x-0 top-0 z-2 mx-auto flex max-w-3xl flex-wrap items-center gap-2 rounded bg-coal/85 p-1.5 pl-3">
          <label className="flex min-w-52 flex-1 items-center gap-3 text-lg font-bold text-white">
            <span className="w-20 truncate">{SLOTS[selected]}</span>
            <SizeSlider value={layout[selected].size} onChange={(size) => setPlace(selected, { size })} />
          </label>
          <Button variant="steel" className="px-3! text-lg!" onClick={mirrorLayout}>
            Sağı sola al
          </Button>
          <Button variant="steel" className="px-3! text-lg!" onClick={resetLayout}>
            Varsayılan
          </Button>
          <Button className="px-4! text-lg!" onClick={onClose}>
            Bitti
          </Button>
        </div>
      </HudArea>
    </div>
  );
}
