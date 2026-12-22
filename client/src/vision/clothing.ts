import { colorDistance, dominantColor, rgbToHsv, type Hsv } from '@lasertag/shared';
import { chestOf, type Hitbox, type Limb, type Point } from './hitbox.ts';
import { BODY_MATCH, PATCH_MATCH, type Outfit } from './recognize.ts';
import type { Lock } from './useAimLoop.ts';

const GRID = 24;
/** Gövdenin kenarındaki arka plan ve kollar karışmasın diye merkezdeki bu oran okunur. */
const INNER = 0.6;

let ctx: CanvasRenderingContext2D | null = null;
function scratch(): CanvasRenderingContext2D {
  if (!ctx) {
    const c = document.createElement('canvas');
    c.width = c.height = GRID;
    ctx = c.getContext('2d', { willReadFrequently: true })!;
  }
  return ctx;
}

/** Videonun verilen dikdörtgenini küçük bir ızgaraya indirger. Pikseller cihazdan çıkmaz. */
function readRegion(video: HTMLVideoElement, x: number, y: number, w: number, h: number): Uint8ClampedArray {
  const c = scratch();
  c.clearRect(0, 0, GRID, GRID);
  c.drawImage(video, x, y, w, h, 0, 0, GRID, GRID);
  return c.getImageData(0, 0, GRID, GRID).data;
}

/** Kafadan vurulsa bile kıyafet gövdeden okunur; yüz rengi oyuncuyu ayırt etmez. */
export function clothingColor(video: HTMLVideoElement, body: NonNullable<Hitbox['body']>): Hsv | null {
  const cx = body.reduce((s, p) => s + p.x, 0) / body.length;
  const cy = body.reduce((s, p) => s + p.y, 0) / body.length;
  const quad: Point[] = body.map((p) => ({ x: cx + (p.x - cx) * INNER, y: cy + (p.y - cy) * INNER }));
  const xs = quad.map((p) => p.x);
  const ys = quad.map((p) => p.y);
  const x = Math.max(0, Math.min(...xs));
  const y = Math.max(0, Math.min(...ys));
  const w = Math.min(video.videoWidth, Math.max(...xs)) - x;
  const h = Math.min(video.videoHeight, Math.max(...ys)) - y;
  if (w < 2 || h < 2) return null;
  return dominantColor(readRegion(video, x, y, w, h))?.color ?? null;
}

/** Kolun veya bacağın orta kısmındaki kumaşın rengi. */
function limbColor(video: HTMLVideoElement, { a, b, r }: Limb): Hsv | null {
  // Eklem kıvrımları yerine orta kısım okunur.
  const half = Math.max(1, r * INNER);
  const [x, y] = [(a.x + b.x) / 2 - half, (a.y + b.y) / 2 - half];
  if (x < 0 || y < 0 || x + 2 * half > video.videoWidth || y + 2 * half > video.videoHeight) return null;
  return dominantColor(readRegion(video, x, y, 2 * half, 2 * half))?.color ?? null;
}

/** Hedefin üstünde okunabilen renkler; oyuncu bunlardan tanınır. */
export function readOutfit(video: HTMLVideoElement, { zone, box, cloth }: Lock): Outfit {
  if (cloth) return { tops: [{ color: cloth, max: PATCH_MATCH }], legs: [] };
  if (!box) return { tops: [], legs: [] };
  const { body, covered, limbs, size } = box;
  const top = (color: Hsv | null, max: number) => (color ? [{ color, max }] : []);
  return {
    tops: [
      ...(body ? top(clothingColor(video, covered ? chestOf(body) : body), BODY_MATCH) : []),
      ...(zone === 'body' ? top(patchColor(video, size), PATCH_MATCH) : []),
      ...limbs.filter((l) => l.sleeve).flatMap((l) => top(limbColor(video, l), PATCH_MATCH)),
    ],
    // Yarı örtülü kişide bacağın yerinde duvar olabilir.
    legs: covered ? [] : legColors(video, box),
  };
}

/** Bacaklar görünüyorsa pantolonun rengi. */
export function legColors(video: HTMLVideoElement, box: Hitbox): Hsv[] {
  return box.limbs.filter((l) => l.thigh).flatMap((l) => limbColor(video, l) ?? []);
}

/** Kare merkezindeki küçük parçanın rengi. `size`: hedefin gövde boyu (px). */
function patchColor(video: HTMLVideoElement, size: number): Hsv | null {
  const side = Math.max(4, size * 0.12);
  const [x, y] = [(video.videoWidth - side) / 2, (video.videoHeight - side) / 2];
  return dominantColor(readRegion(video, x, y, side, side))?.color ?? null;
}

/** Kişi algılanamazsa: kare merkezindeki kumaşın rengi. */
export function centerColor(video: HTMLVideoElement): Hsv | null {
  if (!video.videoWidth) return null;
  const size = Math.min(video.videoWidth, video.videoHeight) * 0.2;
  const x = (video.videoWidth - size) / 2;
  const y = (video.videoHeight - size) / 2;
  return dominantColor(readRegion(video, x, y, size, size))?.color ?? null;
}

const CLOTH_DISTANCE = 0.22;
/** Nişan noktasındaki piksellerin en az bu kadarı kıyafet renginde olmalı. */
const CLOTH_CENTER = 0.6;
/** Çevrenin bundan fazlası aynı renkse o bir kol değil duvar veya eşyadır. */
const CLOTH_AROUND = 0.4;

/**
 * Izgaranın tam ortasında, çevresinden ayrılan bir kıyafet parçası varsa onun rengi.
 * Siyah, gri ve beyaz her yerde bulunduğundan yalnızca canlı renkler aranır.
 */
export function clothAtCenter(pixels: ArrayLike<number>, known: readonly Hsv[]): Hsv | null {
  const size = Math.sqrt(pixels.length / 4);
  const seen = Array.from({ length: size * size }, (_, i) =>
    rgbToHsv(pixels[i * 4]!, pixels[i * 4 + 1]!, pixels[i * 4 + 2]!),
  );
  const nearCenter = (i: number) =>
    Math.abs((i % size) + 0.5 - size / 2) < 2 && Math.abs(Math.floor(i / size) + 0.5 - size / 2) < 2;
  return (
    known.find((color) => {
      if (color.s < 0.35 || color.v < 0.2) return false;
      let [center, inCenter, all] = [0, 0, 0];
      seen.forEach((c, i) => {
        const same = colorDistance(c, color) < CLOTH_DISTANCE;
        if (same) all++;
        if (!nearCenter(i)) return;
        center++;
        if (same) inCenter++;
      });
      return inCenter / center >= CLOTH_CENTER && all / seen.length <= CLOTH_AROUND;
    }) ?? null
  );
}

/**
 * Nişan noktasındaki küçük parça tanıtılmış bir kıyafetin rengindeyse o renk. Gövdesi yarı örtülü
 * kişide duvarı gövdeden ayırır. `size`: hedefin gövde boyu (px).
 */
export function clothUnderAim(video: HTMLVideoElement, known: readonly Hsv[], size: number): Hsv | null {
  const seen = patchColor(video, size);
  if (!seen) return null;
  const best = known.reduce<Hsv | null>(
    (a, b) => (a && colorDistance(seen, a) <= colorDistance(seen, b) ? a : b),
    null,
  );
  return best && colorDistance(seen, best) < CLOTH_DISTANCE ? best : null;
}

/** Kare merkezinde, tanıtılmış oyunculardan birinin kıyafeti görünüyor mu? */
export function clothInSight(video: HTMLVideoElement, known: readonly Hsv[], zoom: number): Hsv | null {
  if (!known.length) return null;
  const size = (Math.min(video.videoWidth, video.videoHeight) * 0.4) / zoom;
  const [x, y] = [(video.videoWidth - size) / 2, (video.videoHeight - size) / 2];
  return clothAtCenter(readRegion(video, x, y, size, size), known);
}
