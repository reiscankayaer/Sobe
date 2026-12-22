import type { ReactNode, Ref } from 'react';
import type { Place, SlotId } from '../settings.ts';
import { useSettings } from '../settings.ts';

/** Düğmelerin yerleştiği alan; çentik ve ana ekran çubuğunun dışında kalır. */
export function HudArea({ area, children }: { area?: Ref<HTMLDivElement>; children: ReactNode }) {
  return (
    <div className="safe-screen pointer-events-none absolute inset-0">
      <div ref={area} className="relative size-full">
        {children}
      </div>
    </div>
  );
}

export const slotStyle = ({ x, y, size }: Place) => ({
  left: `${x}%`,
  top: `${y}%`,
  scale: size,
});
export const SLOT = 'pointer-events-auto absolute -translate-1/2';

/** Oyuncunun ayarladığı yerlere dizilen düğmeler. */
export function HudLayout({ slots }: { slots: Partial<Record<SlotId, ReactNode>> }) {
  const { layout } = useSettings();
  return (
    <HudArea>
      {(Object.keys(layout) as SlotId[]).map(
        (id) =>
          slots[id] && (
            <div key={id} className={SLOT} style={slotStyle(layout[id])}>
              {slots[id]}
            </div>
          ),
      )}
    </HudArea>
  );
}
