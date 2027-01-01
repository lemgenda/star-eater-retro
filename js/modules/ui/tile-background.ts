/** The backgrounds of Retro and Futuristic: six tiles, three by two, in each layer of depth. */
import type { Box, Composition, LayerId, LayerLook, LayerSpeeds, Picture, Size } from './background-layers.ts';

const COLUMNS = 3;
const ROWS = 2;

type TileStyle = 'retro' | 'futuristic';

/** The picture addresses of one tile; null where a layer leaves the tile empty. */
export type TilePictures = Readonly<Record<LayerId, string | null>>;

const SPEEDS: Readonly<Record<TileStyle, LayerSpeeds>> = {
  retro: { stars: 5, gas: 15, galaxy: 25, object: 25 },
  futuristic: { stars: 5, gas: 13, galaxy: 25, object: 25 },
};

/**
 * On the black of the screen blend a lower opacity dims a layer exactly as a
 * lower brightness does. Every projectile stays brighter than the whitest pixel
 * (`tests/unit/futuristic-style.test.ts`).
 */
export const TILE_LOOKS: Readonly<Record<TileStyle, Readonly<Record<LayerId, LayerLook>>>> = {
  retro: {
    base: { opacity: 1, brightness: 0.62, saturation: 0.82, join: 'source-over', blend: 'source-over' },
    stars: { opacity: 0.72, brightness: 1, join: 'screen', blend: 'screen' },
    gas: { opacity: 0.38, brightness: 1, join: 'screen', blend: 'screen' },
    galaxy: { opacity: 0.48, brightness: 1, join: 'screen', blend: 'screen' },
    object: { opacity: 0.58, brightness: 0.78, join: 'source-over', blend: 'source-over' },
  },
  futuristic: {
    base: { opacity: 1, brightness: 0.44, saturation: 0.7, join: 'source-over', blend: 'source-over' },
    stars: { opacity: 0.24, brightness: 1, join: 'screen', blend: 'screen' },
    gas: { opacity: 0.189, brightness: 1, join: 'screen', blend: 'screen' },
    galaxy: { opacity: 0.231, brightness: 1, join: 'screen', blend: 'screen' },
    object: { opacity: 0.34, brightness: 0.68, join: 'source-over', blend: 'source-over' },
  },
};

/** The room of a tile, larger by a share of its width at each side, and at its top and bottom. */
const cell = (index: number, across = 0, down = 0) => ({ width, height }: Size): Box => {
  const w = width / COLUMNS;
  const h = height / ROWS;
  return { x: (index % COLUMNS) * w - across * w, y: Math.floor(index / COLUMNS) * h - down * w, width: w * (1 + 2 * across), height: h + 2 * down * w };
};

/** A square in the middle of the tile, as wide as its longer or its shorter side: a square picture is seen whole in it. */
const square = (index: number, side: 'longer' | 'shorter') => (layer: Size): Box => {
  const { x, y, width, height } = cell(index)(layer);
  const length = side === 'longer' ? Math.max(width, height) : Math.min(width, height);
  return { x: x + (width - length) / 2, y: y + (height - length) / 2, width: length, height: length };
};

/** A random place in the tile, kept off its edges to leave room for the parallax shift. */
const objectPlace = (): readonly [number, number] => [0.15 + Math.random() * 0.7, 0.15 + Math.random() * 0.7];

function picture(style: TileStyle, id: LayerId, index: number, url: string): Picture {
  const how: Omit<Picture, 'box'> = id === 'object' ? { url, fit: 0.5, at: objectPlace() } : { url, fit: 'cover', at: [0.5, 0.5] };
  if (id === 'object' && style === 'retro') return { ...how, box: cell(index) };
  // Neighbours overlap, and their still pictures fade into each other, so no tile
  // ends in a straight line. The moving pictures end in black by themselves.
  if (id === 'base') return { ...how, box: cell(index, 0.08, 0.08), fade: [0.14, 0.16] };
  // The pictures of Retro are square. Cut to the tile of a wide screen, two galaxies
  // met in a straight line. Their last rows are not quite black, hence the fade.
  if (style === 'retro') return { ...how, box: square(index, id === 'galaxy' ? 'shorter' : 'longer'), fade: [0.02, 0.02] };
  return { ...how, box: cell(index, 0.103, 0.1) };
}

export function tileComposition(style: TileStyle, tiles: readonly TilePictures[]): Composition {
  const pictures = (id: LayerId): readonly Picture[] => tiles.flatMap((tile, index) => {
    const url = tile[id];
    return url === null ? [] : [picture(style, id, index, url)];
  });
  return {
    pictures: { base: pictures('base'), stars: pictures('stars'), gas: pictures('gas'), galaxy: pictures('galaxy'), object: pictures('object') },
    looks: TILE_LOOKS[style],
    speeds: SPEEDS[style],
  };
}
