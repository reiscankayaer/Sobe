import { describe, expect, it } from 'vitest';
import { buildHitbox, findAim, onChest, zoneAt, type Landmark } from '../src/vision/hitbox.ts';

const W = 1280;
const H = 720;

/** Verilen merkezde ayakta duran kişi. `turn` 1: karşıdan, 0: tam yandan. */
function person(cx: number, scale = 1, turn = 1): Landmark[] {
  const at = (x: number, y: number): Landmark => ({
    x: (cx + x * scale) / W,
    y: (360 + y * scale) / H,
    visibility: 0.99,
  });
  const lm = Array.from({ length: 33 }, () => at(0, 200));
  const face: [number, number][] = [
    [0, -150],
    [6, -158],
    [10, -158],
    [14, -158],
    [-6, -158],
    [-10, -158],
    [-14, -158],
    [25, -153],
    [-25, -153],
    [8, -138],
    [-8, -138],
  ];
  face.forEach(([x, y], i) => (lm[i] = at(x, y)));
  lm[11] = at(55 * turn, -100);
  lm[12] = at(-55 * turn, -100);
  lm[23] = at(35 * turn, 50);
  lm[24] = at(-35 * turn, 50);
  // Kollar yana açık, bacaklar dik.
  for (const [side, i] of [
    [1, 0],
    [-1, 1],
  ] as const) {
    lm[13 + i] = at(110 * side * turn, -60);
    lm[15 + i] = at(170 * side * turn, -60);
    lm[19 + i] = at(185 * side * turn, -60);
    lm[25 + i] = at(35 * side * turn, 140);
    lm[27 + i] = at(35 * side * turn, 230);
    lm[31 + i] = at(45 * side * turn, 245);
  }
  return lm;
}
const zone = (lm: Landmark[], x: number, y: number) => zoneAt(buildHitbox(lm, W, H)!, { x, y });

describe('hitbox', () => {
  it('kafa, gövde ve boşluğu ayırır', () => {
    const p = person(640);
    expect(zone(p, 640, 210)).toBe('head');
    expect(zone(p, 640, 185)).toBe('head'); // alın
    expect(zone(p, 640, 330)).toBe('body');
    expect(zone(p, 690, 270)).toBe('body');
    expect(zone(p, 760, 330)).toBeNull();
    expect(zone(p, 675, 480)).toBe('limb'); // bacak
    expect(zone(p, 790, 300)).toBe('limb'); // ön kol
    expect(zone(p, 640, 520)).toBeNull(); // bacakların arası
    expect(zone(p, 700, 200)).toBeNull(); // omzun üstü
  });

  it('yan duran kişinin gövdesi çizgiye dönüşmez', () => {
    expect(zone(person(640, 1, 0), 660, 330)).toBe('body');
    expect(zone(person(640, 1, 0), 690, 330)).toBeNull();
  });

  it('profilden bakan kafada ense tarafını da kapsar', () => {
    const p = person(640);
    // Yüz sola dönük: göz, burun ve ağız solda, iki kulak kafanın ortasında.
    for (let i = 0; i <= 10; i++) p[i] = { ...p[i]!, x: (i === 7 || i === 8 ? 640 : 615) / W };
    expect(zone(p, 662, 200)).toBe('head');
    expect(zone(p, 690, 200)).toBeNull();
  });

  it('arkası dönük kişide (sağ-sol yer değiştirir) gövde korunur', () => {
    expect(zone(person(640, 1, -1), 680, 300)).toBe('body');
  });

  it('kadrajda olup görünmeyen kalça gövdeyi örtülü sayar; kadraj dışındaki saymaz', () => {
    const p = person(640);
    expect(buildHitbox(p, W, H)!.covered).toBe(false);
    for (const i of [23, 24]) p[i] = { ...p[i]!, visibility: 0.4 };
    const box = buildHitbox(p, W, H)!;
    expect(box.covered).toBe(true);
    expect(onChest(box.body!, { x: 640, y: 280 })).toBe(true);
    expect(onChest(box.body!, { x: 640, y: 380 })).toBe(false);
    // Dürbünün baktığı dar alanın dışında kalan kalça örtülü değildir.
    expect(buildHitbox(p, W, H, 8)!.covered).toBe(false);
  });

  it('görünmeyen yüz ve omuzlardan bölge üretmez', () => {
    const hidden = person(640).map((l) => ({ ...l, visibility: 0.1 }));
    const box = buildHitbox(hidden, W, H)!;
    expect(box.head).toBeNull();
    expect(box.body).toBeNull();
    expect(buildHitbox([], W, H)).toBeNull();
  });

  it('duvardan yalnızca kolu veya bacağı çıkan kişi oradan vurulur, gerisinden vurulmaz', () => {
    const only = (...seen: number[]) => person(640).map((l, i) => ({ ...l, visibility: seen.includes(i) ? 0.9 : 0.1 }));
    const arm = only(13, 15, 19);
    expect(zone(arm, 790, 300)).toBe('limb');
    expect(zone(arm, 640, 330)).toBeNull();
    expect(zone(arm, 640, 210)).toBeNull();
    const leg = only(25, 27, 31);
    expect(zone(leg, 675, 550)).toBe('limb');
    expect(zone(leg, 605, 550)).toBeNull();
  });

  it('üst üste binen kişilerden yakındakini seçer', () => {
    const boxes = [person(640, 0.5), person(640, 1.2)].map((p) => buildHitbox(p, W, H));
    expect(findAim(boxes, { x: 640, y: 360 })).toEqual({ zone: 'body', person: 1 });
    expect(findAim(boxes, { x: 100, y: 100 })).toBeNull();
  });
});
