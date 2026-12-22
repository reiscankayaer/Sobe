import { expect, it } from 'vitest';
import { GAME, WEAPONS } from '@lasertag/shared';
import { Magazine } from '../src/weapon/magazine.ts';

const SPEC = WEAPONS.pistol;

it('atış hızını sınırlar', () => {
  const m = new Magazine('pistol');
  expect(m.pull(0)).toBe('fired');
  expect(m.pull(SPEC.fireCooldownMs - 1)).toBe('blocked');
  expect(m.pull(SPEC.fireCooldownMs)).toBe('fired');
  expect(m.ammo).toBe(SPEC.magazineSize - 2);
});

it('mermi bitince ateş etmez, şarjör değişince dolar', () => {
  const m = new Magazine('pistol');
  expect(m.startReload(0)).toBe(false); // zaten dolu
  let t = 0;
  for (let i = 0; i < SPEC.magazineSize; i++) expect(m.pull((t += 1000))).toBe('fired');
  expect(m.pull((t += 1000))).toBe('empty');
  expect(m.startReload(t)).toBe(true);
  expect(m.startReload(t + 1)).toBe(false);
  expect(m.pull(t + SPEC.reloadMs - 1)).toBe('blocked');
  expect(m.pull(t + SPEC.reloadMs)).toBe('fired');
  expect(m.ammo).toBe(SPEC.magazineSize - 1);
});

it('silah bırakılınca yarım şarjör iptal olur, ele alınınca kısa süre bekler', () => {
  const m = new Magazine('rifle');
  m.pull(0);
  m.startReload(10);
  m.holster(20);
  m.draw(5_000);
  expect(m.ammo).toBe(WEAPONS.rifle.magazineSize - 1);
  expect(m.pull(5_000 + GAME.switchMs - 1)).toBe('blocked');
  expect(m.pull(5_000 + GAME.switchMs)).toBe('fired');
});
