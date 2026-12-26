/**
 * The canvas of a drawn scene. Modern paints it sharp; Retro paints the same
 * drawing on a small canvas with few colours, which the page scales up without
 * smoothing.
 */
import { Kit, STAGE, type Painter } from './kit.ts';

const MODERN_WIDTH = 1280;
const RETRO_WIDTH = 256;
/** On the small canvas the outline must not eat the shapes. */
const RETRO_OUTLINE = 1.25;
/** The order in which a 4 x 4 block of pixels takes the next colour. */
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ten levels of each colour. */
const LEVEL = 25.5;
/** Darker pixels, with all three colours added, stay flat. */
const DITHER_FROM = 190;
const DITHER_DEPTH = 12;
const BLACK_BELOW = 21;
const GAIN = 1.06;

/** Reduce the picture to the colours of Retro, in place. */
export function toRetroColours({ data, width }: Pick<ImageData, 'data' | 'width'>): void {
  for (let i = 0; i + 2 < data.length; i += 4) {
    const x = (i / 4) % width;
    const y = Math.floor(i / 4 / width);
    const light = (data[i] ?? 0) + (data[i + 1] ?? 0) + (data[i + 2] ?? 0);
    const offset = light < DITHER_FROM ? 0 : ((DITHER[(y % 4) * 4 + (x % 4)] ?? 0) / 16 - 0.47) * DITHER_DEPTH;
    for (let channel = i; channel < i + 3; channel++) {
      const value = data[channel] ?? 0;
      data[channel] = value < BLACK_BELOW ? 0 : Math.round((value * GAIN + offset) / LEVEL) * LEVEL;
    }
  }
}

export class DrawnScreen {
  readonly canvas = document.createElement('canvas');
  readonly #kit: Kit;
  readonly #retro: boolean;

  constructor(retro: boolean) {
    this.#retro = retro;
    const { canvas } = this;
    canvas.width = retro ? RETRO_WIDTH : MODERN_WIDTH;
    canvas.height = canvas.width * STAGE.height / STAGE.width;
    canvas.className = retro ? 'scene-picture scene-pixels' : 'scene-picture';
    const ctx = canvas.getContext('2d', { willReadFrequently: retro });
    if (ctx === null) throw new Error('No 2D canvas for the scene');
    ctx.scale(canvas.width / STAGE.width, canvas.width / STAGE.width);
    this.#kit = retro ? new Kit(ctx, RETRO_OUTLINE) : new Kit(ctx);
  }

  paint(painter: Painter, seconds: number): void {
    painter(this.#kit, seconds);
    if (!this.#retro) return;
    const { ctx } = this.#kit;
    const image = ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    toRetroColours(image);
    ctx.putImageData(image, 0, 0);
  }
}
