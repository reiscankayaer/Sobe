import { WEAPON_IDS, WEAPONS } from '@lasertag/shared';
import { expect, it } from 'vitest';
import { clipUrls, cycleParts, kitClip, reloadParts, SHOTS } from '../src/audio/samples.ts';
import { RIGS } from '../src/weapon/rigs.ts';

it.each(WEAPON_IDS)('%s: her sesin kaydı var ve ses, hareket bitmeden çalar', (id) => {
  const rig = RIGS[id];
  const { reloadMs, fireCooldownMs } = WEAPONS[id];
  expect(clipUrls(SHOTS[id].clip).length).toBeGreaterThan(1);

  const reload = reloadParts(rig.reload, reloadMs);
  const cycle = cycleParts(rig);
  for (const [part] of [...reload, ...cycle]) expect(clipUrls(kitClip(id, part)), part).not.toHaveLength(0);

  const times = reload.map(([, at]) => at);
  expect(times).toEqual([...times].sort((a, b) => a - b));
  expect(Math.max(...times)).toBeLessThan(reloadMs / 1000);
  for (const [, at] of cycle) expect(at).toBeLessThan(fireCooldownMs / 1000);
});
