/**
 * A background of six tiles (three by two) in five layers of depth. Every
 * layer is one element that holds its pictures of all six tiles, so the browser
 * dims, blends and moves five painted layers, not thirty pictures one by one.
 */
import { LAYERS, moveLayers, type LayerId, type LayerSpeeds } from './background-layers.ts';

const TILES = 6;

/** The picture addresses of one tile; null where a layer leaves the tile empty. */
export type TilePictures = Readonly<Record<LayerId, string | null>>;

/** A random place in the tile, kept off its edges to leave room for the parallax shift. */
function objectPosition(): string {
  const percent = (): string => `${Math.round(15 + Math.random() * 70)}%`;
  return `${percent()} ${percent()}`;
}

export class TileBackground {
  readonly #speeds: LayerSpeeds;
  readonly #layers: Readonly<Record<LayerId, HTMLDivElement>>;
  readonly #cells: Readonly<Record<LayerId, readonly HTMLDivElement[]>>;

  constructor(root: HTMLElement, style: 'retro' | 'futuristic', speeds: LayerSpeeds) {
    this.#speeds = speeds;
    const make = (className: string): HTMLDivElement => {
      const element = root.ownerDocument.createElement('div');
      element.className = className;
      return element;
    };
    const host = make(`${style}-background`);
    const layer = (id: LayerId): HTMLDivElement => {
      const element = make(`${style}-layer ${style}-layer-${id}`);
      element.append(...this.#cells[id]);
      host.append(element);
      return element;
    };
    const cells = (): HTMLDivElement[] => Array.from({ length: TILES }, () => make(`${style}-tile`));
    this.#cells = { base: cells(), stars: cells(), gas: cells(), galaxy: cells(), object: cells() };
    this.#layers = { base: layer('base'), stars: layer('stars'), gas: layer('gas'), galaxy: layer('galaxy'), object: layer('object') };
    root.append(host);
  }

  /** The steps that show new pictures, one for each layer. */
  change(tiles: readonly TilePictures[]): (() => void)[] {
    return LAYERS.map((id) => () => {
      for (const [index, cell] of this.#cells[id].entries()) {
        const url = tiles[index]?.[id] ?? null;
        cell.style.backgroundImage = url === null ? 'none' : `url("${url}")`;
        if (id === 'object') cell.style.backgroundPosition = objectPosition();
      }
    });
  }

  move(x: number, y: number): void {
    moveLayers(this.#layers, this.#speeds, x, y);
  }
}
