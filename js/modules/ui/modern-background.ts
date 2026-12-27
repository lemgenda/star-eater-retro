/**
 * Modern's background: five layers that hold the pictures of all six cells. No
 * picture is cropped, so none ends in a straight line. Black and the plain space
 * of the pictures disappear by blending.
 */
import type { Composition, LayerId, LayerLook, LayerSpeeds, Picture, Size } from './background-layers.ts';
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

/** The space colour of the pictures, as dull as they are: their edges do not show on it. */
const GROUND = '#080d14';

const LOOKS: Readonly<Record<LayerId, LayerLook>> = {
  base: { opacity: 1, brightness: 0.28, saturation: 0.65, join: 'lighten', blend: 'source-over', ground: GROUND },
  stars: { opacity: 0.24, brightness: 0.42, join: 'lighten', blend: 'screen' },
  gas: { opacity: 0.22, brightness: 0.36, join: 'lighten', blend: 'screen' },
  galaxy: { opacity: 0.26, brightness: 0.4, join: 'lighten', blend: 'screen' },
  object: { opacity: 0.22, brightness: 0.4, join: 'source-over', blend: 'source-over' },
};

/** The height of a picture, as a share of the layer. */
const PICTURE = 0.62;
const OBJECT = 0.26;

type Place = readonly [number, number];

const whole = ({ width, height }: Size) => ({ x: 0, y: 0, width, height });

/** The place of a cell. The layer reaches past the arena, so the outer pictures stand a little in from its sides. */
const cellPlace = (cell: number): Place => [(8 + (cell % COLUMNS) * 42) / 100, Math.floor(cell / COLUMNS)];

/** A random place inside a cell, kept off its edges to leave room for the parallax shift. */
function objectPlace(cell: number, random: () => number): Place {
  const share = (index: number, count: number): number => (index + 0.15 + random() * 0.7) / count;
  return [share(cell % COLUMNS, COLUMNS), share(Math.floor(cell / COLUMNS), ROWS)];
}

export function modernComposition(random: () => number = Math.random): Composition {
  const cells = Array.from({ length: CELLS }, (_, cell) => cell);
  const gas = randomCells(CELLS, 0.65, random);
  const galaxy = randomCells(CELLS, 0.5, random);
  const picture = (url: string, at: Place, fit = PICTURE): Picture => ({ url, box: whole, fit, at });
  const place = (id: LayerId, chosen: ReadonlySet<number>): Picture[] =>
    cells.filter((cell) => chosen.has(cell)).map((cell) => picture(choose(PICTURES[id], random), cellPlace(cell)));
  const bases = shuffled(PICTURES.base, random);
  return {
    pictures: {
      base: cells.flatMap((cell) => bases.slice(cell, cell + 1).map((url) => picture(url, cellPlace(cell)))),
      // One picture per row, repeated across it.
      stars: shuffled(PICTURES.stars, random).slice(0, ROWS).map((url, row) => ({ ...picture(url, [0.5, row]), repeat: true })),
      gas: place('gas', gas),
      galaxy: place('galaxy', galaxy),
      object: cells.filter((cell) => galaxy.has(cell)).map((cell) => picture(choose(PICTURES.object, random), objectPlace(cell, random), OBJECT)),
    },
    looks: LOOKS,
    speeds: SPEEDS,
  };
}
