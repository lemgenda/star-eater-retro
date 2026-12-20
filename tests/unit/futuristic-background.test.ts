import { describe, expect, it } from 'vitest';
import {
  createFuturisticBackground,
  FUTURISTIC_BACKGROUND_LAYERS,
  FUTURISTIC_BACKGROUND_TILES,
} from '../../shared/futuristic-background.ts';

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

describe('Futuristic level background composition', () => {
  it('uses all six base tiles exactly once and gives every tile a star layer', () => {
    const tiles = createFuturisticBackground(seeded(42));
    expect(tiles).toHaveLength(6);
    expect(tiles.map((tile) => tile.base).sort()).toEqual([...FUTURISTIC_BACKGROUND_TILES].sort());
    for (const tile of tiles) expect(FUTURISTIC_BACKGROUND_LAYERS.stars).toContain(tile.stars);
  });

  it('adds gas and galaxy overlays to one through six tiles independently', () => {
    for (let seed = 0; seed < 100; seed++) {
      const tiles = createFuturisticBackground(seeded(seed));
      const gas = tiles.filter((tile) => tile.gas !== null);
      const galaxy = tiles.filter((tile) => tile.galaxy !== null);
      expect(gas.length).toBeGreaterThanOrEqual(1);
      expect(gas.length).toBeLessThanOrEqual(6);
      expect(galaxy.length).toBeGreaterThanOrEqual(1);
      expect(galaxy.length).toBeLessThanOrEqual(6);
      for (const tile of gas) expect(FUTURISTIC_BACKGROUND_LAYERS.gas).toContain(tile.gas);
      for (const tile of galaxy) expect(FUTURISTIC_BACKGROUND_LAYERS.galaxy).toContain(tile.galaxy);
    }
  });

  it('keeps a level composition stable when the caller reuses its result', () => {
    const first = createFuturisticBackground(seeded(7));
    const repeated = createFuturisticBackground(seeded(7));
    expect(repeated).toEqual(first);
  });
});
