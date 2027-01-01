import { describe, expect, it } from 'vitest';
import { LAYERS, type Box } from '../../js/modules/ui/background-layers.ts';
import { placePicture } from '../../js/modules/ui/layer-painter.ts';
import { tileComposition, type TilePictures } from '../../js/modules/ui/tile-background.ts';

/** The pictures of Retro are square. */
const PICTURE = { width: 1024, height: 1024 };
/** A phone on its side, a desktop window, and an upright tablet. */
const SCREENS = [{ width: 1084, height: 470 }, { width: 1587, height: 893 }, { width: 800, height: 1100 }];
const TILES: readonly TilePictures[] = Array.from({ length: 6 }, () => ({ base: 'base', stars: 'stars', gas: 'gas', galaxy: 'galaxy', object: 'object' }));

const overlap = (a: Box, b: Box): boolean => a.x + a.width > b.x && b.x + b.width > a.x && a.y + a.height > b.y && b.y + b.height > a.y;

// Beta reports of 2026-12-31: "two galaxies clip in the middle".
describe('the Retro background', () => {
  const { pictures, looks } = tileComposition('retro', TILES);

  it.each(SCREENS)('shows every picture of stars, gas and galaxies whole at $width by $height', (layer) => {
    for (const id of ['stars', 'gas', 'galaxy'] as const) {
      for (const picture of pictures[id]) {
        const seen = picture.window?.(layer) ?? picture.box(layer);
        const placed = placePicture(picture, picture.box(layer), PICTURE);
        expect(placed.height).toBeCloseTo(seen.height);
        expect(placed.width).toBeCloseTo(seen.width);
      }
      // What lies over its neighbour must not black it out.
      expect(looks[id].join).toBe('screen');
    }
  });

  it.each(SCREENS)('keeps two galaxies apart at $width by $height', (layer) => {
    const boxes = pictures.galaxy.map((picture) => picture.box(layer));
    for (const [index, box] of boxes.entries()) {
      for (const other of boxes.slice(index + 1)) expect(overlap({ ...box, width: box.width - 0.01, height: box.height - 0.01 }, other)).toBe(false);
    }
  });

  it('lets the still pictures fade into each other', () => {
    for (const picture of pictures.base) expect(picture.fade).toBeDefined();
    expect(LAYERS.every((id) => pictures[id].length === 6)).toBe(true);
  });
});
