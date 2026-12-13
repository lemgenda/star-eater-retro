/**
 * Loads the active style's single-colour sprites through the asset
 * registry and caches tinted rasters per (sprite, colour, size)
 * (guide 8.13).
 */
import { errorContext, logger } from '../core/logger.ts';
import { DEFAULT_VISUAL_STYLE, type VisualStyleId } from '../../../shared/visual-styles.ts';
import { assetRegistry, type AssetRegistry } from './asset-registry.ts';

/** Every logical sprite id of the base art. */
export const spriteNames = (): readonly string[] => assetRegistry.ids();

export class SpriteCache {
  readonly #registry: AssetRegistry;
  readonly #images = new Map<string, HTMLImageElement>();
  readonly #tinted = new Map<string, HTMLCanvasElement>();
  #style: VisualStyleId = DEFAULT_VISUAL_STYLE;

  constructor(registry: AssetRegistry = assetRegistry) {
    this.#registry = registry;
  }

  /** The style whose art is loaded. */
  get style(): VisualStyleId {
    return this.#style;
  }

  /** Loads `style`'s art (falling back to the base art per sprite) and drops the old rasters. */
  async load(style: VisualStyleId = DEFAULT_VISUAL_STYLE): Promise<void> {
    const urls = await this.#registry.resolve(style);
    this.#images.clear();
    this.#tinted.clear();
    this.#style = style;
    await Promise.all(
      [...urls].map(async ([name, url]) => {
        const img = new Image();
        img.decoding = 'async';
        img.src = url;
        try {
          await img.decode();
          this.#images.set(name, img);
        } catch (error) {
          if (!(error instanceof DOMException)) throw error;
          logger.warning('sprite.loadFailed', { name, style, ...errorContext(error) });
        }
      }),
    );
  }

  get(name: string, color: string, size: number): HTMLCanvasElement | null {
    const px = Math.max(4, Math.round(size));
    const key = `${name}|${color}|${px}`;
    const hit = this.#tinted.get(key);
    if (hit !== undefined) return hit;
    const img = this.#images.get(name);
    if (img === undefined) return null;
    const canvas = document.createElement('canvas');
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext('2d');
    if (ctx === null) return null;
    const ratio = img.naturalWidth > 0 ? img.naturalHeight / img.naturalWidth : 1;
    const w = ratio > 1 ? px / ratio : px;
    const h = ratio > 1 ? px : px * ratio;
    ctx.drawImage(img, (px - w) / 2, (px - h) / 2, w, h);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, px, px);
    this.#tinted.set(key, canvas);
    return canvas;
  }
}
