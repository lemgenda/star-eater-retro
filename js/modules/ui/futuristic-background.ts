/**
 * Deterministic per-level composition for the Futuristic background.
 *
 * Each level uses all six base scene tiles in a shuffled 3x2 field. Every
 * tile receives a Stars layer; Gasses and Galaxy objects are independently
 * assigned to a random subset containing at least one and at most six tiles.
 * The caller supplies a seed derived from the run RNG without advancing it.
 */
import { Rng } from '../core/rng.ts';

export const FUTURISTIC_BACKGROUND_ASSETS = {
  base: [
    'background-layer-extension-tile-01.jpg',
    'background-layer-extension-tile-02.jpg',
    'background-layer-extension-tile-03.jpg',
    'background-layer-extension-tile-04.jpg',
    'background-layer-extension-tile-05.jpg',
    'background-layer-extension-tile-06.jpg',
  ],
  stars: [
    'parallax-layer-stars-tile-01.jpg',
    'parallax-layer-stars-tile-02.jpg',
    'parallax-layer-stars-tile-03.jpg',
    'parallax-layer-stars-tile-04.jpg',
  ],
  gasses: [
    'parallax-layer-gas-tile-01.jpg',
    'parallax-layer-gas-tile-02.jpg',
    'parallax-layer-gas-tile-03.jpg',
    'parallax-layer-gas-tile-04.jpg',
  ],
  galaxyObjects: [
    'parallax-layer-galaxy-object-tile-01.jpg',
    'parallax-layer-galaxy-object-tile-02.jpg',
    'parallax-layer-galaxy-object-tile-03.jpg',
    'parallax-layer-galaxy-object-tile-04.jpg',
  ],
} as const;

export interface FuturisticBackgroundTile {
  readonly base: string;
  readonly stars: string;
  readonly gasses: string | null;
  readonly galaxyObjects: string | null;
}

const shuffle = <T>(rng: Rng, source: readonly T[]): T[] => {
  const values = [...source];
  for (let i = values.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    const left = values[i] as T;
    const right = values[j] as T;
    values[i] = right;
    values[j] = left;
  }
  return values;
};

const selectedSlots = (rng: Rng, count: number): Set<number> =>
  new Set(shuffle(rng, [0, 1, 2, 3, 4, 5]).slice(0, count));

/** Generate a stable composition for one level without consuming simulation RNG state. */
export function generateFuturisticBackground(level: number, seed: number): readonly FuturisticBackgroundTile[] {
  const safeLevel = Math.max(1, Math.floor(level));
  const levelSeed = (seed ^ Math.imul(safeLevel, 0x9e3779b9)) >>> 0;
  const rng = new Rng(levelSeed);
  const bases = shuffle(rng, FUTURISTIC_BACKGROUND_ASSETS.base);
  const gasSlots = selectedSlots(rng, rng.int(1, bases.length));
  const galaxySlots = selectedSlots(rng, rng.int(1, bases.length));

  return bases.map((base, index) => ({
    base,
    stars: rng.pick(FUTURISTIC_BACKGROUND_ASSETS.stars),
    gasses: gasSlots.has(index) ? rng.pick(FUTURISTIC_BACKGROUND_ASSETS.gasses) : null,
    galaxyObjects: galaxySlots.has(index) ? rng.pick(FUTURISTIC_BACKGROUND_ASSETS.galaxyObjects) : null,
  }));
}
