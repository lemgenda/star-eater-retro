import { describe, expect, it } from 'vitest';
import { retroLogo } from '../../js/modules/render/retro-logo.ts';

describe('logo of Retro', () => {
  it.each(['square', 'plate'] as const)('draws the %s one in few solid colours on a clear ground', (shape) => {
    const { width, height, data } = retroLogo(shape);
    expect(data).toHaveLength(width * height * 4);
    const colours = new Set<string>();
    let clear = 0;
    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3];
      expect(alpha === 0 || alpha === 255).toBe(true);
      if (alpha === 0) clear += 1;
      else colours.add([data[i], data[i + 1], data[i + 2]].join(','));
    }
    expect(clear).toBeGreaterThan(0);
    expect(colours.size).toBeGreaterThan(4);
    expect(colours.size).toBeLessThanOrEqual(32);
    expect(retroLogo(shape).data).toEqual(data);
  });

  it('makes the one of the plate wide and the other almost square', () => {
    const plate = retroLogo('plate');
    const square = retroLogo('square');
    expect(plate.width / plate.height).toBeGreaterThan(3);
    expect(square.width / square.height).toBeCloseTo(1, 0);
  });
});
