/**
 * Loads the active style's sprites through the asset registry and caches
 * tinted rasters per (sprite, colour, size) (guide 8.13). The gameplay
 * colour is applied two ways: today's single-colour base art is filled
 * with it, and a style's own shaded greyscale art is multiplied by it, so
 * its light and shadow survive while the colour still tells the enemy
 * kind (spec 9).
 */
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import { RetryWait } from '../core/retry-wait.ts';
import { DEFAULT_VISUAL_STYLE, PIXEL_ART_STYLES, pixelGridOf, type VisualStyleId } from '../../../shared/visual-styles.ts';
import { assetRegistry, type AssetRegistry } from './asset-registry.ts';
import { RETRO_COLLECTABLES } from './retro-collectables.ts';
import { retroUnit } from './retro-units.ts';

/** Fixed tones of a pixel bitmap; `#` takes the gameplay colour. */
const HIGHLIGHT = '#ffffff';
const DARK = '#10131f';
/** The variants of one enemy differ a little in size but share one bitmap. */
const NEAR_SIZE = 1.1;
/** Black over the gameplay colour, for its shadow. */
const SHADOW = 'rgb(0 0 0 / 40%)';

const isPixelArt = (name: string): name is keyof typeof RETRO_COLLECTABLES => Object.hasOwn(RETRO_COLLECTABLES, name);

/** What Retro draws for a sprite id, pixel by pixel; null where it tints the base art. */
const retroPixels = (name: string): readonly string[] | null => (isPixelArt(name) ? RETRO_COLLECTABLES[name] : retroUnit(name));

/** Every logical sprite id of the base art. */
export const spriteNames = (): readonly string[] => assetRegistry.ids();

/** The decoded image at `url`; null, and logged, when it cannot be loaded. */
async function decoded(name: string, url: string, style: VisualStyleId): Promise<HTMLImageElement | null> {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  try {
    await img.decode();
    return img;
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    logger.warning('sprite.loadFailed', { name, style, ...errorContext(error) });
    return null;
  }
}

export class SpriteCache {
  readonly #registry: AssetRegistry;
  #images = new Map<string, HTMLImageElement>();
  readonly #tinted = new Map<string, HTMLCanvasElement>();
  /** Pixel bitmaps by their rows, then by colour. */
  readonly #pixels = new WeakMap<readonly string[], Map<string, HTMLCanvasElement>>();
  /** Sprites drawn from the style's own shaded art rather than the base art. */
  #shaded = new Set<string>();
  /** Art to be fetched when it is asked for: choices, and what failed to load. */
  #waiting = new Map<string, string>();
  #style: VisualStyleId = DEFAULT_VISUAL_STYLE;
  /** Counts the styles asked for: only the newest one is shown. */
  #asked = 0;
  readonly #retry: RetryWait;

  constructor(registry: AssetRegistry = assetRegistry, retry: RetryWait = new RetryWait()) {
    this.#registry = registry;
    this.#retry = retry;
  }

  /** The style whose art is loaded. */
  get style(): VisualStyleId {
    return this.#style;
  }

  /**
   * Loads `style`'s art (falling back to the base art per sprite). The art on
   * show stays until all of it has arrived or failed, so a change of style never
   * shows a hole; what failed is asked for again when it is drawn. A load that
   * arrives after a newer one was asked for is dropped.
   */
  async load(style: VisualStyleId = DEFAULT_VISUAL_STYLE): Promise<void> {
    const asked = ++this.#asked;
    const urls = await this.#registry.resolve(style);
    const own = await this.#registry.own(style);
    const waiting = new Map(await this.#registry.choices(style));
    const images = new Map<string, HTMLImageElement>();
    const failed: string[] = [];
    await Promise.all([...urls].map(async ([name, url]) => {
      const img = await decoded(name, url, style);
      if (img !== null) {
        images.set(name, img);
        return;
      }
      failed.push(name);
      waiting.set(name, url);
    }));
    if (asked !== this.#asked) return;
    this.#images = images;
    this.#tinted.clear();
    this.#retry.clear();
    for (const name of failed) this.#retry.failed(name);
    this.#style = style;
    this.#shaded = new Set(own.keys());
    this.#waiting = waiting;
  }

  /** Fetches one waiting sprite of the style on show. */
  async #fetch(name: string, url: string): Promise<void> {
    const images = this.#images;
    const img = await decoded(name, url, this.#style);
    // Another style may have come meanwhile, with images of its own.
    if (images !== this.#images) return;
    if (img !== null) {
      images.set(name, img);
      this.#retry.succeeded(name);
      return;
    }
    this.#retry.failed(name);
    this.#waiting.set(name, url);
  }

  /** The decoded image itself, for art drawn frame by frame; null while it is not loaded. Asking for one that waits starts loading it. */
  image(name: string): HTMLImageElement | null {
    const url = this.#waiting.get(name);
    if (url !== undefined && this.#retry.ready(name)) {
      this.#waiting.delete(name);
      detach(this.#fetch(name, url), 'sprite.choiceRejected');
    }
    return this.#images.get(name) ?? null;
  }

  /** A pixel bitmap painted in `color`, one canvas pixel per character. */
  pixels(rows: readonly string[], color: string): HTMLCanvasElement | null {
    const painted = this.#pixels.get(rows) ?? new Map<string, HTMLCanvasElement>();
    this.#pixels.set(rows, painted);
    const hit = painted.get(color);
    if (hit !== undefined) return hit;
    const canvas = document.createElement('canvas');
    canvas.width = rows[0]?.length ?? 0;
    canvas.height = rows.length;
    const ctx = canvas.getContext('2d');
    if (ctx === null) return null;
    for (const [y, row] of rows.entries()) {
      for (let x = 0; x < row.length; x++) {
        const tone = row[x];
        if (tone === '.') continue;
        ctx.fillStyle = tone === '#' || tone === '-' ? color : tone === '+' ? HIGHLIGHT : DARK;
        ctx.fillRect(x, y, 1, 1);
        if (tone !== '-') continue;
        ctx.fillStyle = SHADOW;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    painted.set(color, canvas);
    return canvas;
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
    const rows = this.#style === 'retro' ? retroPixels(name) : null;
    const bitmap = rows === null ? null : this.pixels(rows, color);
    const img = bitmap === null ? this.image(name) : null;
    if (bitmap === null && img === null) return null;
    const canvas = document.createElement('canvas');
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext('2d');
    if (ctx === null) return null;
    if (bitmap !== null) {
      // Pixel for pixel and centred. A bitmap changes its size only to fit a small
      // picture of the HUD, or when the wreck of a boss grows.
      const fits = bitmap.width <= px && (isPixelArt(name) || px <= bitmap.width * NEAR_SIZE);
      const side = fits ? bitmap.width : px;
      ctx.imageSmoothingEnabled = side < bitmap.width;
      ctx.drawImage(bitmap, Math.floor((px - side) / 2), Math.floor((px - side) / 2), side, side);
      this.#tinted.set(key, canvas);
      return canvas;
    }
    if (img === null) return null;
    const ratio = img.naturalWidth > 0 ? img.naturalHeight / img.naturalWidth : 1;
    const w = ratio > 1 ? px / ratio : px;
    const h = ratio > 1 ? px : px * ratio;
    const x = (px - w) / 2;
    const y = (px - h) / 2;
    ctx.imageSmoothingEnabled = !PIXEL_ART_STYLES.includes(this.#style);
    ctx.drawImage(img, x, y, w, h);
    // Futuristic's own sprites are finished, coloured art and keep their
    // palette. Base art it falls back to is single-colour and needs the tint:
    // without it some sprites are black on the dark arena.
    if (this.#style !== 'futuristic' || !this.#shaded.has(name)) {
      ctx.fillStyle = color;
      if (this.#shaded.has(name)) {
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillRect(0, 0, px, px);
        ctx.globalCompositeOperation = 'destination-in';
        ctx.drawImage(img, x, y, w, h);
      } else {
        ctx.globalCompositeOperation = 'source-in';
        ctx.fillRect(0, 0, px, px);
      }
    }
    this.#tinted.set(key, canvas);
    return canvas;
  }
}
