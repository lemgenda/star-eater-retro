/** The items of the game as pictures in a window: a canvas names its item in `data-item`. */
import type { CollectableKind } from '../config/schemas.ts';
import type { GameConfig } from '../config/game-config.ts';
import { COLLECTABLE_COLORS } from '../render/collectable-painter.ts';
import type { SpriteCache } from '../render/sprite-cache.ts';

/** The side of a picture on the page; sharp screens get twice the pixels. */
const PICTURE = 96;
const RETRO_PICTURE = 48;

const isKind = (config: GameConfig, kind: string): kind is CollectableKind => kind in config.rules.collectables.kinds;

export class ItemPictures {
  readonly #config: GameConfig;
  readonly #sprites: Pick<SpriteCache, 'get' | 'style'>;

  constructor(config: GameConfig, sprites: Pick<SpriteCache, 'get' | 'style'>) {
    this.#config = config;
    this.#sprites = sprites;
  }

  /** Draw every item under `root` in the style on show. */
  draw(root: ParentNode): void {
    for (const canvas of root.querySelectorAll<HTMLCanvasElement>('canvas[data-item]')) this.#draw(canvas);
  }

  #draw(canvas: HTMLCanvasElement): void {
    const kind = canvas.dataset['item'] ?? '';
    if (!isKind(this.#config, kind)) throw new Error(`No item is called "${kind}"`);
    const retro = this.#sprites.style === 'retro';
    const size = retro ? RETRO_PICTURE : PICTURE;
    canvas.width = size;
    canvas.height = size;
    const picture = this.#sprites.get(this.#config.rules.collectables.kinds[kind].sprite, COLLECTABLE_COLORS[kind], size);
    const ctx = canvas.getContext('2d');
    if (picture === null || ctx === null) return;
    ctx.imageSmoothingEnabled = !retro;
    ctx.drawImage(picture, 0, 0, size, size);
  }
}
