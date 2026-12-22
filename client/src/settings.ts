import { useSyncExternalStore } from 'react';

export const CROSSHAIR_STYLES = {
  cross: 'Artı',
  dot: 'Nokta',
  ring: 'Halka',
  corners: 'Köşe',
} as const;
export type CrosshairStyle = keyof typeof CROSSHAIR_STYLES;
export const COLORS = {
  '#ffffff': 'Beyaz',
  '#ff2020': 'Kırmızı',
  '#39ff6a': 'Yeşil',
  '#28d7ff': 'Mavi',
  '#ffe14a': 'Sarı',
  '#ff5ad1': 'Pembe',
} as const;
export type LaserColor = keyof typeof COLORS;

export const SLOTS = {
  fire: 'Ateş',
  scope: 'Dürbün',
  reload: 'Şarjör',
  medkit: 'Sağlık kiti',
  weapons: 'Silahlar',
  health: 'Can',
} as const;
export type SlotId = keyof typeof SLOTS;
/** Düğmenin orta noktası (ekranın yüzdesi) ve boy çarpanı. */
export interface Place {
  x: number;
  y: number;
  size: number;
}
export type Layout = Record<SlotId, Place>;
export const SIZE = { min: 0.7, max: 1.6 };

export const DEFAULT_LAYOUT: Layout = {
  fire: { x: 92, y: 72, size: 1 },
  scope: { x: 92, y: 33, size: 1 },
  reload: { x: 77, y: 89, size: 1 },
  medkit: { x: 77, y: 62, size: 1 },
  weapons: { x: 50, y: 80, size: 1 },
  health: { x: 50, y: 95, size: 1 },
};

export interface Settings {
  crosshair: { style: CrosshairStyle; color: LaserColor; size: number };
  layout: Layout;
}

const KEY = 'sobe.settings';
const DEFAULTS: Settings = {
  crosshair: { style: 'cross', color: '#ffffff', size: 1 },
  layout: DEFAULT_LAYOUT,
};

const between = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === 'number' && value >= min && value <= max ? value : fallback;

/** Kayıt eski sürümden kalmış veya bozulmuş olabilir; geçersiz her alan varsayılana döner. */
export function parseSettings(text: string | null): Settings {
  let raw: {
    crosshair?: Record<string, unknown>;
    layout?: Record<string, Record<string, unknown> | undefined>;
  } = {};
  try {
    raw = JSON.parse(text ?? '{}') ?? {};
  } catch {
    // Okunamayan kayıt yok sayılır.
  }
  const { style, color, size } = raw.crosshair ?? {};
  return {
    crosshair: {
      style: Object.hasOwn(CROSSHAIR_STYLES, String(style)) ? (style as CrosshairStyle) : DEFAULTS.crosshair.style,
      color: Object.hasOwn(COLORS, String(color)) ? (color as LaserColor) : DEFAULTS.crosshair.color,
      size: between(size, SIZE.min, SIZE.max, 1),
    },
    layout: Object.fromEntries(
      Object.entries(DEFAULT_LAYOUT).map(([id, d]) => {
        const p = raw.layout?.[id];
        return [
          id,
          {
            x: between(p?.x, 0, 100, d.x),
            y: between(p?.y, 0, 100, d.y),
            size: between(p?.size, SIZE.min, SIZE.max, 1),
          },
        ];
      }),
    ) as Layout,
  };
}

let settings: Settings | undefined;
const read = () => (settings ??= parseSettings(localStorage.getItem(KEY)));
const listeners = new Set<() => void>();

function save(patch: Partial<Settings>): void {
  settings = { ...read(), ...patch };
  localStorage.setItem(KEY, JSON.stringify(settings));
  listeners.forEach((l) => l());
}

export function useSettings(): Settings {
  return useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, read);
}

export const setCrosshair = (patch: Partial<Settings['crosshair']>) =>
  save({ crosshair: { ...read().crosshair, ...patch } });
export const setPlace = (id: SlotId, patch: Partial<Place>) =>
  save({
    layout: { ...read().layout, [id]: { ...read().layout[id], ...patch } },
  });
export const resetLayout = () => save({ layout: DEFAULT_LAYOUT });
/** Solaklar için bütün düğmeleri karşı tarafa geçirir. */
export const mirrorLayout = () =>
  save({
    layout: Object.fromEntries(Object.entries(read().layout).map(([id, p]) => [id, { ...p, x: 100 - p.x }])) as Layout,
  });
