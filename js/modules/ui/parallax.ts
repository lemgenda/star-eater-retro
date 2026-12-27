/**
 * The parallax background of all three styles: picks the pictures of a level,
 * and moves the layers against the ship. Stars, gas and galaxies have black
 * backgrounds, which blending removes. The space objects are transparent
 * sprites, one per file: every WebP in a style's `spawnable-objects/` folder
 * joins the random pick. `background-canvas.ts` draws them.
 */
import { DEFAULT_VISUAL_STYLE, VISUAL_STYLE_IDS, type VisualStyleId } from '../../../shared/visual-styles.ts';
import type { World } from '../world/types.ts';
import { BackgroundCanvas, type BackgroundOptions } from './background-canvas.ts';
import type { Composition } from './background-layers.ts';
import { modernComposition } from './modern-background.ts';
import { choose, randomCells, randomIndex, shuffled } from './random-pick.ts';
import { tileComposition } from './tile-background.ts';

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

function futuristicComposition(): Composition {
  const url = (name: string | null): string | null => (name === null ? null : assetUrl(name));
  return tileComposition('futuristic', generateBackgroundLayout().map((tile) => ({
    base: url(tile.base), stars: url(tile.stars), gas: url(tile.gas), galaxy: url(tile.galaxy), object: url(tile.object),
  })));
}

function retroComposition(): Composition {
  const url = (names: readonly string[]): string => {
    const name = choose(names, Math.random);
    const found = RETRO_URL_BY_NAME.get(name);
    if (found === undefined) throw new Error(`Missing Retro background asset: ${name}`);
    return found;
  };
  const bases = shuffled(RETRO_BASE_TILES, Math.random).slice(0, 6);
  const gasCells = randomCells(bases.length, 0.65, Math.random);
  const galaxyCells = randomCells(bases.length, 0.5, Math.random);
  return tileComposition('retro', bases.map((base, cell) => ({
    base: url([base]),
    stars: url(RETRO_STAR_TILES),
    gas: gasCells.has(cell) ? url(RETRO_GAS_TILES) : null,
    galaxy: galaxyCells.has(cell) ? url(RETRO_GALAXY_TILES) : null,
    object: galaxyCells.has(cell) ? url(RETRO_OBJECTS) : null,
  })));
}

const COMPOSE: Readonly<Record<VisualStyleId, () => Composition>> = {
  retro: retroComposition,
  modern: () => modernComposition(),
  futuristic: futuristicComposition,
};

export class Parallax {
  readonly #root: HTMLElement;
  readonly #background: BackgroundCanvas;
  #x = 0;
  #y = 0;
  #level = 0;
  #style: VisualStyleId;
  /** What each style shows at this level, once it was worn there. */
  #compositions = new Map<VisualStyleId, Composition>();

  constructor(root: HTMLElement, options?: BackgroundOptions) {
    this.#root = root;
    this.#background = new BackgroundCanvas(root, options);
    this.#style = this.#worn();
    this.#show(true);
  }

  /** Follows the style, the level and the ship. */
  update(world: World | null): void {
    const style = this.#worn();
    const level = world?.run.level ?? this.#level;
    const restyled = style !== this.#style;
    if (level !== this.#level) this.#compositions.clear();
    if (restyled || level !== this.#level) {
      this.#style = style;
      this.#level = level;
      this.#show(restyled);
    }
    if (world === null) return;
    const { width, height } = world.config.rules.arena;
    const still = this.#root.ownerDocument.body.classList.contains('reduced-motion');
    const x = still ? 0 : (world.player.pos.x / width) * 2 - 1;
    const y = still ? 0 : (world.player.pos.y / height) * 2 - 1;
    if (Math.abs(x - this.#x) < 0.004 && Math.abs(y - this.#y) < 0.004) return;
    this.#x = x;
    this.#y = y;
    this.#background.move(x, y);
  }

  /** The style on the page. */
  #worn(): VisualStyleId {
    const named = this.#root.ownerDocument.body.dataset['style'];
    return VISUAL_STYLE_IDS.find((style) => style === named) ?? DEFAULT_VISUAL_STYLE;
  }

  #show(atOnce: boolean): void {
    this.#root.dataset['backgroundLevel'] = String(this.#level);
    const composition = this.#compositions.get(this.#style) ?? COMPOSE[this.#style]();
    this.#compositions.set(this.#style, composition);
    this.#background.show(composition, atOnce);
  }
}
