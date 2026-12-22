import { expect, it } from 'vitest';
import { rgbToHsv, type Hsv } from '@lasertag/shared';
import { BODY_MATCH, recognize } from '../src/vision/recognize.ts';

const [red, blue, jeans, black] = [
  rgbToHsv(200, 30, 30),
  rgbToHsv(30, 60, 190),
  rgbToHsv(52, 70, 110),
  rgbToHsv(25, 25, 28),
];
const can = { name: 'Can', color: red, legs: jeans };
const ece = { name: 'Ece', color: blue, legs: null };
const see = (top: Hsv | null, ...legs: Hsv[]) =>
  recognize({ tops: top ? [{ color: top, max: BODY_MATCH }] : [], legs }, [can, ece])?.name;

it('tanıtılan oyuncuyu ışık değişse de tanır', () => {
  expect(see(rgbToHsv(140, 24, 22), rgbToHsv(40, 54, 84))).toBe('Can');
  expect(see(red)).toBe('Can'); // bacakları görünmüyor
  expect(see(blue, black)).toBe('Ece'); // pantolonu tanıtılmamış
});

it('oyunda olmayan kişiyi saymaz', () => {
  expect(see(rgbToHsv(40, 160, 60), jeans)).toBeUndefined(); // yeşil tişört
  expect(see(rgbToHsv(230, 120, 20), jeans)).toBeUndefined(); // turuncu
  expect(see(black, jeans)).toBeUndefined();
  expect(see(red, rgbToHsv(215, 200, 160))).toBeUndefined(); // aynı tişört, başka pantolon
});

it('yalnızca bacağı görüneni pantolonundan tanır', () => {
  expect(see(null, jeans)).toBe('Can');
  expect(see(null, rgbToHsv(215, 200, 160))).toBeUndefined();
  expect(see(null)).toBeUndefined();
});
