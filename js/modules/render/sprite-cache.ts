/**
 * Loads one presentation style's single-colour sprites and caches tinted
 * rasters per (sprite, colour, size) (guide 8.13). The URLs come from the
 * asset registry, which falls back to today's art per asset.
 */
import { DEFAULT_VISUAL_STYLE, type VisualStyle } from '../../../shared/visual-styles.ts';
import { errorContext, logger } from '../core/logger.ts';
import { styleAssets, type AssetUrls } from './asset-registry.ts';

export class SpriteCache {
  readonly #images = new Map<string, HTMLImageElement>();
  readonly #tinted = new Map<string, HTMLCanvasElement>();
  readonly #resolve: (style: VisualStyle) => Promise<AssetUrls>;
  #style: VisualStyle | null = null;

  /** `resolve` is the asset registry; tests pass their own. */
  constructor(resolve: (style: VisualStyle) => Promise<AssetUrls> = styleAssets) {
    this.#resolve = resolve;
  }

  /** The style whose sprites are loaded, or null before the first load. */
  get style(): VisualStyle | null {
    return this.#style;
  }

  /** Loads a style's sprites, replacing those of the previous style. */
  async load(style: VisualStyle = DEFAULT_VISUAL_STYLE): Promise<void> {
    const urls = await this.#resolve(style);
    const images = new Map<string, HTMLImageElement>();
    await Promise.all(
      [...urls].map(async ([name, url]) => {
        const img = new Image();
        img.decoding = 'async';
        img.src = url;
        try {
          await img.decode();
          images.set(name, img);
        } catch (error) {
          if (!(error instanceof DOMException)) throw error;
          logger.warning('sprite.loadFailed', { name, style, ...errorContext(error) });
        }
      }),
    );
    // Swap in one step, so a frame never mixes two styles' sprites.
    this.#images.clear();
    for (const [name, img] of images) this.#images.set(name, img);
    this.#tinted.clear();
    this.#style = style;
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
