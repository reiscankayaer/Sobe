import { expect, it } from 'vitest';
import { clothAtCenter } from '../src/vision/clothing.ts';
import { closestByColor, colorDistance, dominantColor, rgbToHsv, SIMILAR_DISTANCE } from '@lasertag/shared';

const pixels = (...groups: [count: number, r: number, g: number, b: number][]) =>
  groups.flatMap(([n, r, g, b]) => Array.from({ length: n }, () => [r, g, b, 255]).flat());

it('desen ve gölgeye rağmen baskın rengi bulur', () => {
  // Kırmızı tişört: ton 0 sınırının iki yanı, beyaz logo, siyah gölge.
  const res = dominantColor(pixels([40, 200, 20, 30], [40, 200, 30, 20], [25, 250, 250, 250], [20, 10, 10, 10]))!;
  expect(Math.min(res.color.h, 360 - res.color.h)).toBeLessThan(5);
  expect(res.share).toBeCloseTo(0.64, 1);
  expect(dominantColor([])).toBeNull();
});

it('ışık değişse de doğru oyuncuyu seçer', () => {
  const players = [
    { name: 'kırmızı', color: rgbToHsv(200, 30, 30) },
    { name: 'mavi', color: rgbToHsv(30, 60, 190) },
    { name: 'siyah', color: rgbToHsv(25, 25, 28) },
    { name: 'beyaz', color: rgbToHsv(235, 235, 230) },
    { name: 'renksiz', color: null },
  ];
  const seen = (r: number, g: number, b: number) => closestByColor(rgbToHsv(r, g, b), players)?.name;
  expect(seen(120, 22, 20)).toBe('kırmızı'); // gölgede
  expect(seen(70, 100, 230)).toBe('mavi'); // güneşte
  expect(seen(50, 48, 50)).toBe('siyah');
  expect(seen(190, 188, 180)).toBe('beyaz');
  expect(seen(40, 200, 60)).toBeUndefined(); // oyunda yeşil giyen yok
});

it('duvardan çıkan kolu kıyafet renginden tanır, aynı renk duvarı saymaz', () => {
  const red = rgbToHsv(180, 40, 35);
  /** 24x24 kare: ortadan geçen `width` hücrelik kol, gerisi duvar. */
  const scene = (width: number, arm: number[], wall: number[]) =>
    Array.from({ length: 576 }, (_, i) => [...(Math.abs((i % 24) - 11.5) < width / 2 ? arm : wall), 255]).flat();
  const [sleeve, gray] = [
    [170, 38, 34],
    [150, 150, 145],
  ];
  expect(clothAtCenter(scene(6, sleeve, gray), [rgbToHsv(30, 60, 190), red])).toBe(red);
  expect(clothAtCenter(scene(24, sleeve, gray), [red])).toBeNull(); // kırmızı duvar
  expect(clothAtCenter(scene(6, gray, sleeve), [red])).toBeNull(); // nişan kolda değil
  expect(clothAtCenter(scene(6, [30, 30, 32], gray), [rgbToHsv(28, 28, 30)])).toBeNull(); // siyah kıyafet
});

it('yakın renkleri benzer sayar', () => {
  expect(colorDistance(rgbToHsv(200, 30, 30), rgbToHsv(180, 35, 45))).toBeLessThan(SIMILAR_DISTANCE);
  expect(colorDistance(rgbToHsv(200, 30, 30), rgbToHsv(230, 120, 20))).toBeGreaterThan(SIMILAR_DISTANCE);
});
