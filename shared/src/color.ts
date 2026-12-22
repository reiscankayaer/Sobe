/** h: 0–360, s ve v: 0–1. */
export interface Hsv {
  h: number;
  s: number;
  v: number;
}

export function rgbToHsv(r: number, g: number, b: number): Hsv {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d + 6) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  return { h: h * 60, s: max === 0 ? 0 : d / max, v: max / 255 };
}

/** Rengi karşılaştırılabilir bir noktaya çevirir. Koyu piksellerde ton güvenilmez olduğundan ağırlığı azalır. */
function toPoint({ h, s, v }: Hsv): [number, number, number] {
  const chroma = s * Math.min(1, v / 0.3);
  const rad = (h * Math.PI) / 180;
  // Parlaklık ışığa göre çok değişir; ton ve doygunluktan daha az sayılır.
  return [chroma * Math.cos(rad), chroma * Math.sin(rad), v * 0.45];
}

/** 0: aynı renk. Zıt ve canlı renklerde 2'ye yaklaşır. */
export function colorDistance(a: Hsv, b: Hsv): number {
  const [p, q] = [toPoint(a), toPoint(b)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

/** Bundan uzak renkler hiçbir oyuncuya sayılmaz (oyunda olmayan biri). */
export const MAX_MATCH_DISTANCE = 0.3;
/** Lobide bundan yakın iki renk karışabilir diye uyarılır. */
export const SIMILAR_DISTANCE = 0.25;

const HUE_BINS = 18;
const GRAY_BINS = 3;

/**
 * RGBA piksellerin baskın rengi. Pikseller ton (renksizler parlaklık) dilimlerine ayrılır,
 * en kalabalık dilim ve komşularının ortalaması alınır; desen, logo ve gölge sonucu bozmaz.
 * `share`: baskın rengin pikseller içindeki payı.
 */
export function dominantColor(pixels: ArrayLike<number>): { color: Hsv; share: number } | null {
  const colored: Hsv[][] = Array.from({ length: HUE_BINS }, () => []);
  const gray: Hsv[][] = Array.from({ length: GRAY_BINS }, () => []);
  let total = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3]! < 128) continue;
    const c = rgbToHsv(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!);
    total++;
    if (c.s > 0.22 && c.v > 0.15) colored[Math.floor((c.h / 360) * HUE_BINS) % HUE_BINS]!.push(c);
    else gray[Math.min(GRAY_BINS - 1, Math.floor(c.v * GRAY_BINS))]!.push(c);
  }
  if (total === 0) return null;

  // Dilim sınırına denk gelen renk ikiye bölünmesin diye komşu tonlar birlikte sayılır.
  const groups = [
    ...colored.map((bin, i) => [...colored[(i + HUE_BINS - 1) % HUE_BINS]!, ...bin, ...colored[(i + 1) % HUE_BINS]!]),
    ...gray,
  ];
  const best = groups.reduce((a, b) => (b.length > a.length ? b : a));

  let [x, y, s, v] = [0, 0, 0, 0];
  for (const c of best) {
    x += Math.cos((c.h * Math.PI) / 180);
    y += Math.sin((c.h * Math.PI) / 180);
    s += c.s;
    v += c.v;
  }
  const h = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return { color: { h, s: s / best.length, v: v / best.length }, share: best.length / total };
}

/** Görülen renge en yakın oyuncu; hiçbiri yeterince yakın değilse null. */
export function closestByColor<T extends { color: Hsv | null }>(
  seen: Hsv,
  players: T[],
  max = MAX_MATCH_DISTANCE,
): T | null {
  let best: T | null = null;
  let bestDistance = max;
  for (const p of players) {
    if (!p.color) continue;
    const d = colorDistance(seen, p.color);
    if (d < bestDistance) [best, bestDistance] = [p, d];
  }
  return best;
}
