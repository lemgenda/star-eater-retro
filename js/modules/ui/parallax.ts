/**
 * CSS parallax for all three visual styles. Retro and Modern compose six
 * authored tile cells; Futuristic composes six cells from its authored tile
 * set. Stars, gas and galaxy-object layers move at increasing parallax speeds.
 * Their black WebP backgrounds are removed visually with screen blending.
 */
import type { World } from '../world/types.ts';

const RETRO_ASSETS = import.meta.glob<string>(
  '../../../assets/images/styles/retro/background/**/*.webp',
  { query: '?url', import: 'default', eager: true },
);
const RETRO_URL_BY_NAME = new Map(Object.entries(RETRO_ASSETS).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1), url]));
const RETRO_BASE_TILES = Array.from({ length: 12 }, (_, i) => `background-layer-extension-tile-${String(i + 1).padStart(2, '0')}.webp`);
const RETRO_STAR_TILES = Array.from({ length: 4 }, (_, i) => `parallax_stars_0${i + 1}.webp`);
const RETRO_GAS_TILES = Array.from({ length: 4 }, (_, i) => `parallax_gas_0${i + 1}.webp`);
const RETRO_GALAXY_TILES = Array.from({ length: 4 }, (_, i) => `parallax_galaxy_objects_0${i + 1}.webp`);
const RETRO_OBJECT_ATLASES = ['galaxy-objects-retro-sheet-01.webp', 'galaxy-objects-retro-sheet-02.webp'] as const;

const MODERN_ASSETS = import.meta.glob<string>(
  '../../../assets/images/styles/modern/background/**/*.webp',
  { query: '?url', import: 'default', eager: true },
);
const MODERN_URL_BY_NAME = new Map(Object.entries(MODERN_ASSETS).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1), url]));
const ASSETS = import.meta.glob<string>(
  '../../../assets/images/styles/futuristic/background/tiled/*.webp',
  { query: '?url', import: 'default', eager: true },
);
const URL_BY_NAME = new Map(Object.entries(ASSETS).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1), url]));
const SPAWNABLE_OBJECTS = import.meta.glob<string>(
  '../../../assets/images/styles/futuristic/background/spawnable-objects/*.png',
  { query: '?url', import: 'default', eager: true },
);
const OBJECT_URL_BY_NAME = new Map(Object.entries(SPAWNABLE_OBJECTS).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1), url]));
const OBJECT_ATLASES = ['galaxy-objects1.png', 'galaxy-objects2.png'] as const;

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
  readonly object: { readonly atlas: string; readonly column: number; readonly row: number } | null;
}

function randomIndex(length: number, random: () => number): number {
  return Math.min(length - 1, Math.max(0, Math.floor(random() * length)));
}

function choose<T>(items: readonly T[], random: () => number): T {
  const item = items[randomIndex(items.length, random)];
  if (item === undefined) throw new Error('Cannot choose from an empty background layer');
  return item;
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1, random);
    [result[i], result[j]] = [result[j] as T, result[i] as T];
  }
  return result;
}

function randomSubset(length: number, random: () => number): Set<number> {
  const count = 1 + randomIndex(length, random);
  return new Set(shuffled(Array.from({ length }, (_, i) => i), random).slice(0, count));
}

/** Preserve the authored random density while guaranteeing at least one layer cell. */
function randomCells(length: number, probability: number, random: () => number): Set<number> {
  const result = new Set<number>();
  for (let index = 0; index < length; index++) {
    if (random() < probability) result.add(index);
  }
  if (result.size === 0) result.add(randomIndex(length, random));
  return result;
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
    object: galaxyCells.has(index)
      ? { atlas: choose(OBJECT_ATLASES, random), column: randomIndex(3, random), row: randomIndex(3, random) }
      : null,
  }));
}

function assetUrl(name: string): string {
  const url = URL_BY_NAME.get(name);
  if (url === undefined) throw new Error(`Missing Futuristic background asset: ${name}`);
  return url;
}

function objectAssetUrl(name: string): string {
  const url = OBJECT_URL_BY_NAME.get(name);
  if (url === undefined) throw new Error(`Missing Futuristic spawnable object atlas: ${name}`);
  return url;
}

function layer(className: string): HTMLDivElement {
  const element = document.createElement('div');
  element.className = className;
  return element;
}

export class Parallax {
  readonly #root: HTMLElement;
  readonly #retroTiles: readonly { readonly base: HTMLDivElement; readonly stars: HTMLDivElement; readonly gas: HTMLDivElement; readonly galaxy: HTMLDivElement; readonly object: HTMLDivElement }[];
  readonly #modernTiles: readonly { readonly base: HTMLDivElement; readonly stars: HTMLDivElement; readonly gas: HTMLDivElement; readonly galaxy: HTMLDivElement; readonly object: HTMLDivElement }[];
  readonly #tiles: readonly {
    readonly base: HTMLDivElement;
    readonly stars: HTMLDivElement;
    readonly gas: HTMLDivElement;
    readonly galaxy: HTMLDivElement;
    readonly object: HTMLDivElement;
  }[];
  #x = 0;
  #y = 0;
  #level: number | null = null;

  constructor(root: HTMLElement) {
    this.#root = root;
    const background = layer('futuristic-background');
    const grid = layer('futuristic-tile-grid');
    const tiles = Array.from({ length: 6 }, () => {
      const tile = layer('futuristic-tile');
      const base = layer('futuristic-tile-base');
      const stars = layer('futuristic-tile-layer futuristic-tile-stars');
      const gas = layer('futuristic-tile-layer futuristic-tile-gas');
      const galaxy = layer('futuristic-tile-layer futuristic-tile-galaxy');
      const object = layer('futuristic-tile-object');
      tile.append(base, stars, gas, galaxy, object);
      grid.append(tile);
      return { base, stars, gas, galaxy, object };
    });
    background.append(grid);
    this.#root.append(background);
    this.#tiles = tiles;
    const retroBackground = layer('retro-background');
    const retroGrid = layer('retro-tile-grid');
    this.#retroTiles = Array.from({ length: 6 }, () => {
      const tile = layer('retro-tile');
      const base = layer('retro-tile-base');
      const stars = layer('retro-tile-layer retro-tile-stars');
      const gas = layer('retro-tile-layer retro-tile-gas');
      const galaxy = layer('retro-tile-layer retro-tile-galaxy');
      const object = layer('retro-tile-object');
      tile.append(base, stars, gas, galaxy, object);
      retroGrid.append(tile);
      return { base, stars, gas, galaxy, object };
    });
    retroBackground.append(retroGrid);
    this.#root.append(retroBackground);
    const modernBackground = layer('modern-background');
    const modernGrid = layer('modern-tile-grid');
    this.#modernTiles = Array.from({ length: 6 }, () => {
      const tile = layer('modern-tile');
      const base = layer('modern-tile-base');
      const stars = layer('modern-tile-layer modern-tile-stars');
      const gas = layer('modern-tile-layer modern-tile-gas');
      const galaxy = layer('modern-tile-layer modern-tile-galaxy');
      const object = layer('modern-tile-object');
      tile.append(base, stars, gas, galaxy, object);
      modernGrid.append(tile);
      return { base, stars, gas, galaxy, object };
    });
    modernBackground.append(modernGrid);
    this.#root.append(modernBackground);
    this.#renderLevel(0);
  }

  update(world: World | null): void {
    if (world === null) return;
    if (world.run.level !== this.#level) this.#renderLevel(world.run.level);
    const { width, height } = world.config.rules.arena;
    const x = (world.player.pos.x / width) * 2 - 1;
    const y = (world.player.pos.y / height) * 2 - 1;
    if (Math.abs(x - this.#x) < 0.004 && Math.abs(y - this.#y) < 0.004) return;
    this.#x = x;
    this.#y = y;
    this.#root.style.setProperty('--px', x.toFixed(3));
    this.#root.style.setProperty('--py', y.toFixed(3));
  }

  #renderRetroLevel(): void {
    const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)] as T;
    const url = (name: string): string => {
      const found = RETRO_URL_BY_NAME.get(name);
      if (found === undefined) throw new Error(`Missing Retro background asset: ${name}`);
      return found;
    };
    const bases = shuffled(RETRO_BASE_TILES, Math.random).slice(0, 6);
    const gasCells = randomCells(this.#retroTiles.length, 0.65, Math.random);
    const galaxyCells = randomCells(this.#retroTiles.length, 0.5, Math.random);
    for (let i = 0; i < this.#retroTiles.length; i++) {
      const tile = this.#retroTiles[i];
      const base = bases[i];
      if (tile === undefined || base === undefined) continue;
      const gasName = gasCells.has(i) ? pick(RETRO_GAS_TILES) : null;
      const galaxyName = galaxyCells.has(i) ? pick(RETRO_GALAXY_TILES) : null;
      tile.base.style.backgroundImage = `url("${url(base)}")`;
      tile.stars.style.backgroundImage = `url("${url(pick(RETRO_STAR_TILES))}")`;
      tile.gas.style.backgroundImage = gasName === null ? 'none' : `url("${url(gasName)}")`;
      tile.galaxy.style.backgroundImage = galaxyName === null ? 'none' : `url("${url(galaxyName)}")`;
      tile.object.style.backgroundImage = galaxyName === null ? 'none' : `url("${url(pick(RETRO_OBJECT_ATLASES))}")`;
      tile.object.style.backgroundPosition = `${Math.floor(Math.random() * 3) * 50}% ${Math.floor(Math.random() * 3) * 50}%`;
      tile.gas.hidden = gasName === null;
      tile.galaxy.hidden = galaxyName === null;
      tile.object.hidden = galaxyName === null;
    }
  }

  #renderModernLevel(): void {
    const bases = Array.from({ length: 12 }, (_, i) => `background-layer-extension-tile-${String(i + 1).padStart(2, '0')}.webp`);
    const stars = Array.from({ length: 4 }, (_, i) => `paralax-layer-stars-tile0${i + 1}.webp`);
    const gas = Array.from({ length: 4 }, (_, i) => `paralax-layer-gas-tile0${i + 1}.webp`);
    const galaxy = Array.from({ length: 4 }, (_, i) => `paralax-layer-glaxy-object-tile-0${i + 1}.webp`);
    const atlases = ['galaxy-objects1.webp', 'galaxy-objects2.webp'];
    const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)] as T;
    const url = (name: string): string => {
      const found = MODERN_URL_BY_NAME.get(name);
      if (found === undefined) throw new Error(`Missing Modern background asset: ${name}`);
      return found;
    };
    const gasCells = randomCells(this.#modernTiles.length, 0.65, Math.random);
    const galaxyCells = randomCells(this.#modernTiles.length, 0.5, Math.random);
    for (let i = 0; i < this.#modernTiles.length; i++) {
      const tile = this.#modernTiles[i];
      if (tile === undefined) continue;
      const gasName = gasCells.has(i) ? pick(gas) : null;
      const galaxyName = galaxyCells.has(i) ? pick(galaxy) : null;
      tile.base.style.backgroundImage = `url("${url(pick(bases))}")`;
      tile.stars.style.backgroundImage = `url("${url(pick(stars))}")`;
      tile.gas.style.backgroundImage = gasName === null ? 'none' : `url("${url(gasName)}")`;
      tile.galaxy.style.backgroundImage = galaxyName === null ? 'none' : `url("${url(galaxyName)}")`;
      tile.object.style.backgroundImage = galaxyName === null ? 'none' : `url("${url(pick(atlases))}")`;
      tile.object.style.backgroundPosition = `${Math.floor(Math.random() * 3) * 50}% ${Math.floor(Math.random() * 3) * 50}%`;
      tile.gas.hidden = gasName === null;
      tile.galaxy.hidden = galaxyName === null;
      tile.object.hidden = galaxyName === null;
    }
  }

  #renderLevel(level: number): void {
    this.#level = level;
    this.#root.dataset['backgroundLevel'] = String(level);
    this.#renderRetroLevel();
    this.#renderModernLevel();
    const layout = generateBackgroundLayout();
    for (let i = 0; i < this.#tiles.length; i++) {
      const tile = layout[i];
      const elements = this.#tiles[i];
      if (tile === undefined || elements === undefined) continue;
      elements.base.style.backgroundImage = `url("${assetUrl(tile.base)}")`;
      elements.stars.style.backgroundImage = `url("${assetUrl(tile.stars)}")`;
      elements.gas.style.backgroundImage = tile.gas === null ? 'none' : `url("${assetUrl(tile.gas)}")`;
      elements.galaxy.style.backgroundImage = tile.galaxy === null ? 'none' : `url("${assetUrl(tile.galaxy)}")`;
      elements.object.style.backgroundImage = tile.object === null ? 'none' : `url("${objectAssetUrl(tile.object.atlas)}")`;
      elements.object.style.backgroundPosition = tile.object === null ? '0 0' : `${tile.object.column * 50}% ${tile.object.row * 50}%`;
      elements.gas.hidden = tile.gas === null;
      elements.galaxy.hidden = tile.galaxy === null;
      elements.object.hidden = tile.object === null;
      elements.base.dataset['asset'] = tile.base;
      elements.stars.dataset['asset'] = tile.stars;
      elements.gas.dataset['asset'] = tile.gas ?? '';
      elements.galaxy.dataset['asset'] = tile.galaxy ?? '';
      elements.object.dataset['asset'] = tile.object?.atlas ?? '';
      elements.object.dataset['column'] = String(tile.object?.column ?? '');
      elements.object.dataset['row'] = String(tile.object?.row ?? '');
    }
  }
}
