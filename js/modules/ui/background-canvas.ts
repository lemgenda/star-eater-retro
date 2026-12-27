/**
 * The canvas behind the arena. Each of the five layers is painted once, and a
 * frame only puts the five together. As page elements the browser blended three
 * layers of the size of the window in every frame, which halved the frame rate.
 */
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import { LAYERS, layerShift, type Composition, type LayerId, type Size } from './background-layers.ts';
import { paintLayer } from './layer-painter.ts';

/** How far the layers reach past each side of the arena, so that their movement never bares an edge. */
const REACH = 0.12;
/** The most pixels the canvas has across: the pictures are not sharper. */
const MOST_ACROSS = 1920;
/** A new background arrives one layer every so many frames, a quarter of a second in all. */
const FRAMES_PER_LAYER = 3;

type Images = ReadonlyMap<string, HTMLImageElement>;

async function loadImage(url: string): Promise<HTMLImageElement | null> {
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return image;
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    logger.warning('background.loadFailed', { url, ...errorContext(error) });
    return null;
  }
}

export interface BackgroundOptions {
  readonly load?: (url: string) => Promise<HTMLImageElement | null>;
  readonly nextFrame?: (run: () => void) => void;
}

export class BackgroundCanvas {
  readonly #canvas: HTMLCanvasElement;
  readonly #ctx: CanvasRenderingContext2D | null;
  readonly #spare: CanvasRenderingContext2D | null;
  readonly #layers: ReadonlyMap<LayerId, CanvasRenderingContext2D>;
  readonly #load: NonNullable<BackgroundOptions['load']>;
  readonly #nextFrame: NonNullable<BackgroundOptions['nextFrame']>;
  #size: Size = { width: 0, height: 0 };
  #scale = 1;
  #shown: { readonly composition: Composition; readonly images: Images } | null = null;
  /** Counts the compositions asked for: what loads for an older one is dropped. */
  #asked = 0;
  #x = 0;
  #y = 0;

  constructor(root: HTMLElement, { load = loadImage, nextFrame = (run) => { requestAnimationFrame(run); } }: BackgroundOptions = {}) {
    this.#load = load;
    this.#nextFrame = nextFrame;
    const context = (): CanvasRenderingContext2D | null => root.ownerDocument.createElement('canvas').getContext('2d');
    this.#canvas = root.ownerDocument.createElement('canvas');
    this.#canvas.className = 'starfield-canvas';
    this.#ctx = this.#canvas.getContext('2d');
    this.#spare = context();
    this.#layers = new Map(LAYERS.flatMap((id) => {
      const layer = context();
      return layer === null ? [] : [[id, layer] as const];
    }));
    root.append(this.#canvas);
    new ResizeObserver((entries) => {
      const box = entries.at(-1)?.contentRect;
      if (box !== undefined) this.#fit(box);
    }).observe(root);
  }

  /** Shows `composition` once its pictures are there: layer by layer, or all at once where nothing is to be disturbed. */
  show(composition: Composition, atOnce: boolean): void {
    detach(this.#prepare(composition, atOnce), 'background.prepareRejected');
  }

  /** `x` and `y` run from -1 to 1 across the arena. */
  move(x: number, y: number): void {
    this.#x = x;
    this.#y = y;
    this.#draw();
  }

  async #prepare(composition: Composition, atOnce: boolean): Promise<void> {
    const asked = ++this.#asked;
    const urls = [...new Set(LAYERS.flatMap((id) => composition.pictures[id].map(({ url }) => url)))];
    const loaded = await Promise.all(urls.map(async (url) => [url, await this.#load(url)] as const));
    if (asked !== this.#asked) return;
    const images = new Map(loaded.flatMap(([url, image]) => (image === null ? [] : [[url, image] as const])));
    const first = this.#shown === null;
    this.#shown = { composition, images };
    this.#canvas.dataset['pictures'] = LAYERS.map((id) => composition.pictures[id].filter(({ url }) => images.has(url)).length).join(' ');
    if (first || atOnce) this.#paintAll();
    else this.#paintInTurn(asked, [...LAYERS], 0);
  }

  #paintInTurn(asked: number, waiting: LayerId[], frame: number): void {
    // A newer background paints every layer itself.
    if (asked !== this.#asked) return;
    const [next] = waiting;
    if (next === undefined) return;
    const due = frame % FRAMES_PER_LAYER === 0;
    if (due) {
      this.#paint(next);
      this.#draw();
    }
    this.#nextFrame(() => { this.#paintInTurn(asked, due ? waiting.slice(1) : waiting, frame + 1); });
  }

  #paintAll(): void {
    for (const id of LAYERS) this.#paint(id);
    this.#draw();
  }

  #paint(id: LayerId): void {
    const ctx = this.#layers.get(id);
    if (ctx === undefined || this.#spare === null || this.#shown === null || this.#size.width === 0) return;
    const { composition, images } = this.#shown;
    paintLayer(ctx, this.#spare, this.#layerSize(), this.#scale, composition.pictures[id], composition.looks[id], images);
  }

  #layerSize(): Size {
    return { width: this.#size.width * (1 + 2 * REACH), height: this.#size.height * (1 + 2 * REACH) };
  }

  #fit({ width, height }: Size): void {
    if (width === 0 || height === 0 || (width === this.#size.width && height === this.#size.height)) return;
    this.#size = { width, height };
    this.#scale = Math.min(devicePixelRatio, MOST_ACROSS / width);
    const layer = this.#layerSize();
    const resize = (canvas: HTMLCanvasElement, size: Size): void => {
      canvas.width = Math.round(size.width * this.#scale);
      canvas.height = Math.round(size.height * this.#scale);
    };
    resize(this.#canvas, this.#size);
    // Stretched by a part of a pixel to fill its room, the canvas would blur the stars.
    this.#canvas.style.width = `${String(this.#canvas.width / this.#scale)}px`;
    this.#canvas.style.height = `${String(this.#canvas.height / this.#scale)}px`;
    for (const ctx of [this.#spare, ...this.#layers.values()]) if (ctx !== null) resize(ctx.canvas, layer);
    this.#paintAll();
  }

  #draw(): void {
    const ctx = this.#ctx;
    if (ctx === null || this.#shown === null || this.#size.width === 0) return;
    const { looks, speeds } = this.#shown.composition;
    // On whole pixels and in its own size a layer keeps its smallest stars sharp.
    const place = (side: number, shift: number): number => Math.round((shift - REACH * side) * this.#scale);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, this.#canvas.width, this.#canvas.height);
    for (const [id, { canvas }] of this.#layers) {
      ctx.globalCompositeOperation = looks[id].blend;
      ctx.globalAlpha = looks[id].opacity;
      ctx.drawImage(canvas, place(this.#size.width, layerShift(id, speeds, this.#x)), place(this.#size.height, layerShift(id, speeds, this.#y)));
    }
  }
}
