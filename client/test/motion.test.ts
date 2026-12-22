import { expect, it } from 'vitest';
import { WEAPON_IDS, WEAPONS } from '@lasertag/shared';
import { aimFrame, aimHold, blowback, cycleMotion, reloadMotion, rest } from '../src/weapon/motion.ts';
import { RIGS } from '../src/weapon/rigs.ts';
import { Spring } from '../src/weapon/spring.ts';

it.each(WEAPON_IDS)('%s doldurması sıçramadan başlar, akar ve yerine döner', (id) => {
  const rig = RIGS[id];
  let last = rest(rig);
  for (let i = 0; i <= 400; i++) {
    const m = reloadMotion(rig, i / 400);
    expect(Math.hypot(m.arm.x - last.arm.x, m.arm.y - last.arm.y)).toBeLessThan(45);
    expect(m.bolt).toBeGreaterThanOrEqual(-1e-9);
    last = m;
  }
  expect(Math.hypot(last.arm.x, last.arm.y, last.mag.x, last.mag.y, last.x, last.y)).toBeCloseTo(0);
  expect(last.angle).toBeCloseTo(0);
});

it('sürgü ve pompa bir sonraki atıştan önce yerine oturur', () => {
  for (const id of WEAPON_IDS) {
    const { cycle } = RIGS[id];
    if (!cycle) continue;
    expect(cycle.home * 1000).toBeLessThan(WEAPONS[id].fireCooldownMs);
    expect(cycleMotion(RIGS[id], cycle.back).bolt).toBe(1);
    expect(cycleMotion(RIGS[id], cycle.home).bolt).toBe(0);
  }
});

it('sürgülü silah nişanda önce kolu kaldırır, sonra çeker, sonunda ilk kareye döner', () => {
  const rig = RIGS.sniper;
  const frames: number[] = [];
  for (let t = 0; t <= aimHold(rig); t += 0.01) {
    const f = aimFrame(rig, cycleMotion(rig, t), 3);
    if (f !== frames.at(-1)) frames.push(f);
  }
  expect(frames).toEqual([0, 1, 2, 1, 0]);
});

it('boş şarjörde sürgü geride bekler, doldurma bitince kapanır', () => {
  expect(reloadMotion(RIGS.pistol, 0.3, true).bolt).toBe(1);
  expect(reloadMotion(RIGS.pistol, 0.3).bolt).toBe(0);
  expect(reloadMotion(RIGS.pistol, 1, true).bolt).toBe(0);
  expect(reloadMotion(RIGS.ak, 0.3, true).bolt).toBe(0); // AK'nin sürgüsü geride kalmaz
});

it('mekanizma en hızlı silahta bile bir sonraki atıştan önce kapanır', () => {
  const fastest = Math.min(...WEAPON_IDS.map((id) => WEAPONS[id].fireCooldownMs));
  expect(blowback(0.022)).toBe(1);
  expect(blowback(fastest / 1000)).toBe(0);
});

it('yay yavaş karelerde de patlamaz ve yerine oturur', () => {
  const spring = new Spring(620, 42);
  spring.push(30);
  let peak = 0;
  for (let i = 0; i < 40; i++) peak = Math.max(peak, Math.abs(spring.step(0, 0.05)));
  expect(peak).toBeLessThan(2);
  expect(spring.value).toBeCloseTo(0, 3);
});
