import type { WeaponId } from '@lasertag/shared';
import offsets from '../assets/guns/offsets.json';

export type LayerName = 'body' | 'arm' | 'back' | 'mag' | 'bolt' | 'turn1' | 'turn2';
export interface Layer {
  image: HTMLImageElement;
  x: number;
  y: number;
}
export type GunImages = Partial<Record<LayerName, Layer>> & {
  /** Arkadan nişan görünüşleri: ilki kapalı, sonuncusu sürgü geride. */
  aim: HTMLImageElement[];
};

const URLS = import.meta.glob<string>('../assets/guns/*/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
const urlOf = (weapon: WeaponId, name: string) => URLS[`../assets/guns/${weapon}/${name}.webp`]!;
export const cardUrl = (weapon: WeaponId): string => urlOf(weapon, 'card');

const pending = new Map<WeaponId, Promise<GunImages>>();

async function fetchImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

/** Silahın katmanlarını bir kez indirip çözer. */
export function loadGun(weapon: WeaponId): Promise<GunImages> {
  let job = pending.get(weapon);
  if (!job) {
    const layers = Object.entries(offsets[weapon] as Record<string, number[]>);
    const aims = ['aim', 'aim1', 'aim2'].map((name) => urlOf(weapon, name)).filter(Boolean);
    job = Promise.all([
      Promise.all(aims.map(fetchImage)),
      Promise.all(
        layers.map(async ([name, [x = 0, y = 0]]) => [name, { image: await fetchImage(urlOf(weapon, name)), x, y }]),
      ),
    ]).then(([aim, entries]) => ({ ...Object.fromEntries(entries), aim }));
    // Kopan indirme bir sonraki istekte yeniden denenir.
    job.catch(() => pending.delete(weapon));
    pending.set(weapon, job);
  }
  return job;
}

export function preloadGuns(weapons: readonly WeaponId[]): void {
  for (const id of weapons) loadGun(id).catch(console.error);
}
