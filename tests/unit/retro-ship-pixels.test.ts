import { describe, expect, it } from 'vitest';
import { shipPixels } from '../../js/modules/render/retro-ship-pixels.ts';

const SAMPLES = 8;
const INK = 0x05060f;
const RED = 0xc80000;

/** Art of `size` pixels a side; `colour` gives each sample's red, green, blue and alpha. */
function art(size: number, colour: (x: number, y: number) => readonly [number, number, number, number]): Uint8ClampedArray {
  const edge = size * SAMPLES;
  return new Uint8ClampedArray(Array.from({ length: edge * edge }, (_, index) => colour(index % edge, Math.floor(index / edge))).flat());
}

describe('the pixels of the Retro ship', () => {
  it('takes the colour that fills most of a pixel and runs one dark pixel round the ship', () => {
    const middle = (n: number): boolean => n >= SAMPLES * 2 && n < SAMPLES * 3;
    const pixels = shipPixels(art(5, (x, y) => (middle(x) && middle(y) ? [200, 0, 0, 255] : [0, 0, 0, 0])), 5);
    expect(pixels).toEqual([
      -1, -1, -1, -1, -1,
      -1, -1, INK, -1, -1,
      -1, INK, RED, INK, -1,
      -1, -1, INK, -1, -1,
      -1, -1, -1, -1, -1,
    ]);
  });

  it('keeps the colour next to a thin dark line, and leaves a mostly empty pixel out', () => {
    expect(shipPixels(art(1, (x) => (x < 4 ? [10, 10, 20, 255] : [200, 0, 0, 255])), 1)).toEqual([RED]);
    expect(shipPixels(art(1, (x) => (x < 7 ? [10, 10, 20, 255] : [200, 0, 0, 255])), 1)).toEqual([INK]);
    expect(shipPixels(art(1, (x) => (x < 3 ? [200, 0, 0, 255] : [0, 0, 0, 0])), 1)).toEqual([-1]);
  });
});
