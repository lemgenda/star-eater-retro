/**
 * Modern's background: five layers, each one element that holds the pictures
 * of all six cells. No picture is cropped, so none ends in a straight line, and
 * the browser moves one painted layer instead of six. Black and the plain space
 * of the pictures disappear by blending (`css/components/starfield.css`).
 */
import { LAYERS, moveLayers, type LayerId, type LayerSpeeds } from './background-layers.ts';
import { choose, randomCells, shuffled } from './random-pick.ts';

const URLS = Object.entries(import.meta.glob<string>(
  '../../../assets/images/styles/modern/background/**/*.webp',
  { query: '?url', import: 'default', eager: true },
)).sort(([a], [b]) => a.localeCompare(b));
const having = (part: string): readonly string[] => URLS.filter(([path]) => path.includes(part)).map(([, url]) => url);

const PICTURES: Readonly<Record<LayerId, readonly string[]>> = {
  base: having('/background-layer-'),
  stars: having('-stars-'),
  gas: having('-gas-tile'),
  galaxy: having('-glaxy-object-'),
  object: having('/spawnable-objects/'),
};
const SPEEDS: LayerSpeeds = { stars: 5, gas: 15, galaxy: 25, object: 25 };

const COLUMNS = 3;
const ROWS = 2;
const CELLS = COLUMNS * ROWS;

interface Placed {
  readonly url: string;
  readonly at: string;
}

/** The place of a cell. The layer reaches past the arena, so the outer pictures stand a little in from its sides. */
const cellPlace = (cell: number): string => `${String(8 + (cell % COLUMNS) * 42)}% ${String(Math.floor(cell / COLUMNS) * 100)}%`;

/** A random place inside a cell, kept off its edges to leave room for the parallax shift. */
function objectPlace(cell: number, random: () => number): string {
  const share = (index: number, count: number): string => `${String(Math.round(((index + 0.15 + random() * 0.7) / count) * 100))}%`;
  return `${share(cell % COLUMNS, COLUMNS)} ${share(Math.floor(cell / COLUMNS), ROWS)}`;
}

function compose(random: () => number): Readonly<Record<LayerId, readonly Placed[]>> {
  const cells = Array.from({ length: CELLS }, (_, cell) => cell);
  const gas = randomCells(CELLS, 0.65, random);
  const galaxy = randomCells(CELLS, 0.5, random);
  const place = (id: LayerId, chosen: ReadonlySet<number>): Placed[] =>
    cells.filter((cell) => chosen.has(cell)).map((cell) => ({ url: choose(PICTURES[id], random), at: cellPlace(cell) }));
  const bases = shuffled(PICTURES.base, random);
  return {
    base: cells.flatMap((cell) => bases.slice(cell, cell + 1).map((url) => ({ url, at: cellPlace(cell) }))),
    // One picture per row, repeated across it.
    stars: shuffled(PICTURES.stars, random).slice(0, ROWS).map((url, row) => ({ url, at: `50% ${String(row * 100)}%` })),
    gas: place('gas', gas),
    galaxy: place('galaxy', galaxy),
    object: cells.filter((cell) => galaxy.has(cell)).map((cell) => ({ url: choose(PICTURES.object, random), at: objectPlace(cell, random) })),
  };
}

export class ModernBackground {
  readonly #layers: Readonly<Record<LayerId, HTMLDivElement>>;

  constructor(root: HTMLElement) {
    const host = root.ownerDocument.createElement('div');
    host.className = 'modern-background';
    const layer = (id: LayerId): HTMLDivElement => {
      const element = root.ownerDocument.createElement('div');
      element.className = `modern-layer modern-layer-${id}`;
      host.append(element);
      return element;
    };
    this.#layers = { base: layer('base'), stars: layer('stars'), gas: layer('gas'), galaxy: layer('galaxy'), object: layer('object') };
    root.append(host);
  }

  /** The steps that show a new composition for a level, one for each layer. */
  change(random: () => number = Math.random): (() => void)[] {
    const composition = compose(random);
    return LAYERS.map((id) => () => {
      const { style } = this.#layers[id];
      style.backgroundImage = composition[id].map(({ url }) => `url("${url}")`).join(', ');
      style.backgroundPosition = composition[id].map(({ at }) => at).join(', ');
    });
  }

  move(x: number, y: number): void {
    moveLayers(this.#layers, SPEEDS, x, y);
  }
}
