/**
 * Loads the single-colour SVG sprites and caches tinted rasters per
 * (sprite, colour, size) (guide 8.13).
 */
import { errorContext, logger } from '../core/logger.ts';

const urls = import.meta.glob<string>('../../../assets/images/design/*.svg', {
  query: '?url',
  import: 'default',
  eager: true,
});

const byName = new Map<string, string>(
  Object.entries(urls).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -'.svg'.length), url]),
);

export const spriteNames = (): readonly string[] => [...byName.keys()];

export class SpriteCache {
  readonly #images = new Map<string, HTMLImageElement>();
  readonly #tinted = new Map<string, HTMLCanvasElement>();

  async load(): Promise<void> {
    await Promise.all(
      [...byName].map(async ([name, url]) => {
        const img = new Image();
        img.decoding = 'async';
        img.src = url;
        try {
          await img.decode();
          this.#images.set(name, img);
        } catch (error) {
          if (!(error instanceof DOMException)) throw error;
          logger.warning('sprite.loadFailed', { name, ...errorContext(error) });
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
