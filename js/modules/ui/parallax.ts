/**
 * CSS parallax for all three visual styles. Retro and Futuristic compose six
 * authored tile cells; Modern has its own module (`modern-background.ts`). Stars, gas and galaxy-object layers move at increasing parallax speeds.
 * Their black WebP backgrounds are removed visually with screen blending. The
 * space objects are transparent sprites, one per file: every WebP in a style's
 * `spawnable-objects/` folder joins the random pick.
 */
import type { World } from '../world/types.ts';
import { ModernBackground } from './modern-background.ts';
import { choose, randomCells, randomIndex, shuffled } from './random-pick.ts';
import { TileBackground } from './tile-background.ts';

const fileName = (path: string): string => path.slice(path.lastIndexOf('/') + 1);

/** The space-object sprites among a style's background files, in name order. */
function spaceObjects(assets: Readonly<Record<string, string>>): readonly string[] {
  return Object.keys(assets).filter((path) => path.includes('/spawnable-objects/')).map(fileName).sort();
}

const RETRO_ASSETS = import.meta.glob<string>(
  '../../../assets/images/styles/retro/background/**/*.webp',
  { query: '?url', import: 'default', eager: true },
);
const RETRO_URL_BY_NAME = new Map(Object.entries(RETRO_ASSETS).map(([path, url]) => [fileName(path), url]));
const RETRO_BASE_TILES = Array.from({ length: 12 }, (_, i) => `background-layer-extension-tile-${String(i + 1).padStart(2, '0')}.webp`);
const RETRO_STAR_TILES = Array.from({ length: 4 }, (_, i) => `parallax_stars_0${i + 1}.webp`);
const RETRO_GAS_TILES = Array.from({ length: 4 }, (_, i) => `parallax_gas_0${i + 1}.webp`);
const RETRO_GALAXY_TILES = Array.from({ length: 4 }, (_, i) => `parallax_galaxy_objects_0${i + 1}.webp`);
const RETRO_OBJECTS = spaceObjects(RETRO_ASSETS);

const ASSETS = import.meta.glob<string>(
  '../../../assets/images/styles/futuristic/background/**/*.webp',
  { query: '?url', import: 'default', eager: true },
);
const URL_BY_NAME = new Map(Object.entries(ASSETS).map(([path, url]) => [fileName(path), url]));
const OBJECTS = spaceObjects(ASSETS);

const BASE_TILES = Array.from({ length: 13 }, (_, i) => `background-layer-extension-tile-${String(i + 1).padStart(2, '0')}.webp`);
const STAR_TILES = Array.from({ length: 4 }, (_, i) => `paralax-layer-stars-tile0${i + 1}.webp`);
const GAS_TILES = Array.from({ length: 4 }, (_, i) => `paralax-layer-gas-tile0${i + 1}.webp`);
const GALAXY_TILES = [
  'paralax-layer-glaxy-object-tile-01.webp',
  'paralax-layer-glaxy-object-tile-02.webp',
  'paralax-layer-glaxy-object-tile-03.webp',
  'paralax-layer-glaxy-object-tile-04.webp',
];

export interface BackgroundTile {
  readonly base: string;
  readonly stars: string;
  readonly gas: string | null;
  readonly galaxy: string | null;
  readonly object: string | null;
}

function randomSubset(length: number, random: () => number): Set<number> {
  const count = 1 + randomIndex(length, random);
  return new Set(shuffled(Array.from({ length }, (_, i) => i), random).slice(0, count));
}

/** Build a fresh six-cell level background without touching the simulation RNG. */
export function generateBackgroundLayout(random: () => number = Math.random): readonly BackgroundTile[] {
  const selectedBases = shuffled(BASE_TILES, random).slice(0, 6);
  const gasCells = randomSubset(selectedBases.length, random);
  const galaxyCells = randomSubset(selectedBases.length, random);
  return selectedBases.map((base, index) => ({
    base,
    stars: choose(STAR_TILES, random),
    gas: gasCells.has(index) ? choose(GAS_TILES, random) : null,
    galaxy: galaxyCells.has(index) ? choose(GALAXY_TILES, random) : null,
    object: galaxyCells.has(index) ? choose(OBJECTS, random) : null,
  }));
}

function assetUrl(name: string): string {
  const url = URL_BY_NAME.get(name);
  if (url === undefined) throw new Error(`Missing Futuristic background asset: ${name}`);
  return url;
}

/** A new background arrives one layer every so many frames, a quarter of a second in all. */
const FRAMES_PER_LAYER = 3;

export class Parallax {
  readonly #root: HTMLElement;
  readonly #retro: TileBackground;
  readonly #modern: ModernBackground;
  readonly #futuristic: TileBackground;
  #x = 0;
  #y = 0;
  #level: number | null = null;
  /** What is still to change for this level, one entry for each layer. */
  #waiting: (() => void)[] = [];
  #frame = 0;

  constructor(root: HTMLElement) {
    this.#root = root;
    this.#futuristic = new TileBackground(root, 'futuristic', { stars: 5, gas: 13, galaxy: 25, object: 25 });
    this.#retro = new TileBackground(root, 'retro', { stars: 5, gas: 15, galaxy: 25, object: 25 });
    this.#modern = new ModernBackground(root);
    this.#startLevel(0);
    for (const change of this.#waiting) change();
    this.#waiting = [];
  }

  update(world: World | null): void {
    if (world === null) return;
    if (world.run.level !== this.#level) this.#startLevel(world.run.level);
    else if (this.#waiting.length > 0 && this.#frame++ % FRAMES_PER_LAYER === 0) this.#waiting.shift()?.();
    const { width, height } = world.config.rules.arena;
    const x = (world.player.pos.x / width) * 2 - 1;
    const y = (world.player.pos.y / height) * 2 - 1;
    if (Math.abs(x - this.#x) < 0.004 && Math.abs(y - this.#y) < 0.004) return;
    this.#x = x;
    this.#y = y;
    for (const background of [this.#retro, this.#modern, this.#futuristic]) background.move(x, y);
  }

  #retroChange(): (() => void)[] {
    const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)] as T;
    const url = (name: string): string => {
      const found = RETRO_URL_BY_NAME.get(name);
      if (found === undefined) throw new Error(`Missing Retro background asset: ${name}`);
      return found;
    };
    const bases = shuffled(RETRO_BASE_TILES, Math.random).slice(0, 6);
    const gasCells = randomCells(bases.length, 0.65, Math.random);
    const galaxyCells = randomCells(bases.length, 0.5, Math.random);
    return this.#retro.change(bases.map((base, cell) => ({
      base: url(base),
      stars: url(pick(RETRO_STAR_TILES)),
      gas: gasCells.has(cell) ? url(pick(RETRO_GAS_TILES)) : null,
      galaxy: galaxyCells.has(cell) ? url(pick(RETRO_GALAXY_TILES)) : null,
      object: galaxyCells.has(cell) ? url(pick(RETRO_OBJECTS)) : null,
    })));
  }

  /** Pick the pictures of a level. They are shown layer by layer: all at once held up the first frames of the level. */
  #startLevel(level: number): void {
    this.#level = level;
    this.#root.dataset['backgroundLevel'] = String(level);
    const url = (name: string | null): string | null => (name === null ? null : assetUrl(name));
    const changes = [this.#retroChange(), this.#modern.change(), this.#futuristic.change(generateBackgroundLayout().map((tile) => ({
      base: assetUrl(tile.base),
      stars: assetUrl(tile.stars),
      gas: url(tile.gas),
      galaxy: url(tile.galaxy),
      object: url(tile.object),
    })))];
    this.#frame = 0;
    this.#waiting = (changes[0] ?? []).map((_, layer) => () => {
      for (const style of changes) style[layer]?.();
    });
  }
}
