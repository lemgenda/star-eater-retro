import { describe, expect, it } from 'vitest';
import {
  FUTURISTIC_BACKGROUND_ASSETS,
  generateFuturisticBackground,
} from '../../js/modules/ui/futuristic-background.ts';

describe('Futuristic background composition', () => {
  it('uses each of the six base tiles exactly once per level', () => {
    const scene = generateFuturisticBackground(1, 12345);
    expect(scene).toHaveLength(6);
    expect(scene.map((tile) => tile.base).toSorted()).toEqual([...FUTURISTIC_BACKGROUND_ASSETS.base].toSorted());
  });

  it('always assigns a Stars layer to every tile', () => {
    const scene = generateFuturisticBackground(4, 98765);
    expect(scene.every((tile) => FUTURISTIC_BACKGROUND_ASSETS.stars.includes(tile.stars as never))).toBe(true);
  });

  it('assigns Gasses and Galaxy objects to between one and six tiles', () => {
    for (let seed = 0; seed < 100; seed++) {
      const scene = generateFuturisticBackground(7, seed);
      const gasCount = scene.filter((tile) => tile.gasses !== null).length;
      const galaxyCount = scene.filter((tile) => tile.galaxyObjects !== null).length;
      expect(gasCount).toBeGreaterThanOrEqual(1);
      expect(gasCount).toBeLessThanOrEqual(6);
      expect(galaxyCount).toBeGreaterThanOrEqual(1);
      expect(galaxyCount).toBeLessThanOrEqual(6);
    }
  });

  it('is deterministic for the same level and seed', () => {
    expect(generateFuturisticBackground(12, 424242)).toEqual(generateFuturisticBackground(12, 424242));
  });

  it('changes the composition when the level changes', () => {
    expect(generateFuturisticBackground(1, 424242)).not.toEqual(generateFuturisticBackground(2, 424242));
  });
});
