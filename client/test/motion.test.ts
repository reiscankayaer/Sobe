import { expect, it } from 'vitest';
import { WEAPON_IDS, WEAPONS } from '@lasertag/shared';
import { aimFrame, aimHold, cycleMotion, reloadMotion, rest } from '../src/weapon/motion.ts';
import { RIGS } from '../src/weapon/rigs.ts';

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
