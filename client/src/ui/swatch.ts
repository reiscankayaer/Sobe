import type { Hsv } from '@lasertag/shared';

/** HSV rengi CSS'in anladığı HSL yazımına çevirir. */
export function toCss({ h, s, v }: Hsv): string {
  const l = v * (1 - s / 2);
  const m = Math.min(l, 1 - l);
  return `hsl(${h} ${(m === 0 ? 0 : (v - l) / m) * 100}% ${l * 100}%)`;
}
