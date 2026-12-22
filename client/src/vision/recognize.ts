import { closestByColor, MAX_MATCH_DISTANCE, type Hsv } from '@lasertag/shared';

/** Hedefin üstünde görülen renkler. */
export interface Outfit {
  /** Üst kıyafet okumaları, en güvenilir olan önce; `max` kabul edilen en büyük renk farkıdır. */
  tops: { color: Hsv; max: number }[];
  legs: Hsv[];
}
interface Known {
  color: Hsv | null;
  legs: Hsv | null;
}

/** Bütün gövdeden okunan renk ışıkla biraz kayabilir. */
export const BODY_MATCH = MAX_MATCH_DISTANCE;
/** Küçük parçalar (kol, nişan noktası) ten veya desen olabilir; daha sıkı karşılaştırılır. */
export const PATCH_MATCH = 0.22;
/** Pantolon tek başına kanıt değil, yabancıyı eleyen ikinci işarettir. */
const LEGS_MATCH = 0.35;

/** Görülen kişi tanıtılmış oyunculardan hangisi? Üstü uysa da pantolonu uymayan kişi yabancıdır. */
export function recognize<T extends Known>({ tops, legs }: Outfit, players: T[]): T | null {
  const fits = players.filter(
    (p) => !p.legs || !legs.length || legs.some((c) => closestByColor(c, [{ color: p.legs }], LEGS_MATCH)),
  );
  for (const { color, max } of tops) {
    const found = closestByColor(color, fits, max);
    if (found) return found;
  }
  if (tops.length) return null;
  // Yalnızca bacağı görünen kişi pantolonundan tanınır.
  const byLegs = players.map((player) => ({ player, color: player.legs }));
  for (const color of legs) {
    const found = closestByColor(color, byLegs, PATCH_MATCH);
    if (found) return found.player;
  }
  return null;
}
