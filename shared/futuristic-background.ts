/**
 * Shared Futuristic level-background composition.
 *
 * Every one of the six base tiles receives a star layer. Gas and galaxy
 * object overlays are independently assigned to a random subset of one to
 * six tiles. Call once on a level transition; callers keep the result for
 * that level rather than randomising it per frame.
 */
export const FUTURISTIC_BACKGROUND_TILES = [
  'assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-01.jpg',
  'assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-02.jpg',
  'assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-03.jpg',
  'assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-04.jpg',
  'assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-05.jpg',
  'assets/images/styles/futuristic/background/tiled/background-layer-extension-tile-06.jpg',
] as const;

export const FUTURISTIC_BACKGROUND_LAYERS = {
  stars: [
    'assets/images/styles/futuristic/background/tiled/paralax-layer-stars-tile01.jpg',
    'assets/images/styles/futuristic/background/tiled/paralax-layer-stars-tile02.jpg',
    'assets/images/styles/futuristic/background/tiled/paralax-layer-stars-tile03.jpg',
    'assets/images/styles/futuristic/background/tiled/paralax-layer-stars-tile04.jpg',
  ],
  gas: [
    'assets/images/styles/futuristic/background/tiled/paralax-layer-gas-tile01.jpg',
    'assets/images/styles/futuristic/background/tiled/paralax-layer-gas-tile02.jpg',
    'assets/images/styles/futuristic/background/tiled/paralax-layer-gas-tile03.jpg',
    'assets/images/styles/futuristic/background/tiled/paralax-layer-gas-tile04.jpg',
  ],
  galaxy: [
    'assets/images/styles/futuristic/background/tiled/paralax-layer-glaxy-object-tile-0.jpg',
    'assets/images/styles/futuristic/background/tiled/paralax-layer-glaxy-object-tile-01.jpg',
    'assets/images/styles/futuristic/background/tiled/paralax-layer-glaxy-object-tile-02.jpg',
    'assets/images/styles/futuristic/background/tiled/paralax-layer-glaxy-object-tile-03.jpg',
  ],
} as const;

export interface FuturisticBackgroundTile {
  readonly base: string;
  readonly stars: string;
  readonly gas: string | null;
  readonly galaxy: string | null;
}

function integer(random: () => number, min: number, max: number): number {
  return min + Math.floor(Math.min(0.999999999, Math.max(0, random())) * (max - min + 1));
}

function shuffled<T>(values: readonly T[], random: () => number): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = integer(random, 0, i);
    [result[i], result[j]] = [result[j] as T, result[i] as T];
  }
  return result;
}

function overlayAssignments(
  files: readonly string[],
  random: () => number,
): ReadonlyMap<number, string> {
  const count = integer(random, 1, FUTURISTIC_BACKGROUND_TILES.length);
  const positions = shuffled(FUTURISTIC_BACKGROUND_TILES.map((_, i) => i), random).slice(0, count);
  return new Map(positions.map((position) => [position, files[integer(random, 0, files.length - 1)] as string]));
}

/** Builds one six-tile level composition. Pass a seeded RNG for reproducible previews/tests. */
export function createFuturisticBackground(random: () => number = Math.random): readonly FuturisticBackgroundTile[] {
  const bases = shuffled(FUTURISTIC_BACKGROUND_TILES, random);
  const gas = overlayAssignments(FUTURISTIC_BACKGROUND_LAYERS.gas, random);
  const galaxy = overlayAssignments(FUTURISTIC_BACKGROUND_LAYERS.galaxy, random);
  return bases.map((base, index) => ({
    base,
    stars: FUTURISTIC_BACKGROUND_LAYERS.stars[integer(random, 0, FUTURISTIC_BACKGROUND_LAYERS.stars.length - 1)] as string,
    gas: gas.get(index) ?? null,
    galaxy: galaxy.get(index) ?? null,
  }));
}
