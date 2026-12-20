/**
 * Loads the active style's sprites through the asset registry and caches
 * tinted rasters per (sprite, colour, size) (guide 8.13). The gameplay
 * colour is applied to base single-colour art and to the greyscale Retro/
 * Modern sprite packs. Futuristic boss/enemy assets are already colour-coded
 * by their logical IDs, so their source colours are preserved.
 */
import { errorContext, logger } from '../core/logger.ts';
import { DEFAULT_VISUAL_STYLE, PIXEL_ART_STYLES, pixelGridOf, type VisualStyleId } from '../../../shared/visual-styles.ts';
import { assetRegistry, type AssetRegistry } from './asset-registry.ts';

/** Every logical sprite id of the base art. */
export const spriteNames = (): readonly string[] => assetRegistry.ids();

export class SpriteCache {
  readonly #registry: AssetRegistry;
  readonly #images = new Map<string, HTMLImageElement>();
  readonly #tinted = new Map<string, HTMLCanvasElement>();
  /** Logical IDs with style-owned art rather than base fallback art. */
  #shaded = new Set<string>();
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
    this.#shaded = new Set(this.#registry.ownIds(style));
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

  /**
   * The sprite tinted `color`, `size` arena units across. On a pixel grid
   * the raster has one pixel per grid cell, so it lands on the grid 1:1.
   */
  get(name: string, color: string, size: number): HTMLCanvasElement | null {
    const px = Math.max(4, Math.round(size / (pixelGridOf(this.#style) ?? 1)));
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
    const x = (px - w) / 2;
    const y = (px - h) / 2;
    ctx.imageSmoothingEnabled = !PIXEL_ART_STYLES.includes(this.#style);
    ctx.drawImage(img, x, y, w, h);
    ctx.fillStyle = color;
    if (this.#shaded.has(name) && this.#style === 'futuristic') {
      // Futuristic enemy colour families and boss materials are already baked
      // into their WebP sprites. Preserve those colours rather than tinting
      // them a second time with the gameplay colour.
    } else if (this.#shaded.has(name)) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillRect(0, 0, px, px);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(img, x, y, w, h);
    } else {
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillRect(0, 0, px, px);
    }
    this.#tinted.set(key, canvas);
    return canvas;
  }
}
