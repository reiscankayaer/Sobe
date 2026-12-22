import { expect, it } from 'vitest';
import { DEFAULT_LAYOUT, parseSettings } from '../src/settings.ts';

it('bozuk veya eksik ayar kaydını varsayılanla tamamlar', () => {
  expect(parseSettings(null).layout).toEqual(DEFAULT_LAYOUT);
  expect(parseSettings('{bozuk').crosshair.style).toBe('cross');
  const s = parseSettings(
    '{"crosshair":{"style":"ring","color":"url(x)","size":9},"layout":{"fire":{"x":8,"y":-5,"size":1.2}}}',
  );
  expect(s.crosshair).toEqual({ style: 'ring', color: '#ffffff', size: 1 });
  expect(s.layout.fire).toEqual({ x: 8, y: DEFAULT_LAYOUT.fire.y, size: 1.2 });
});
