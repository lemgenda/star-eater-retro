/**
 * The striped warning of a hazard that is about to go live. The stripes of the
 * whole arena are drawn once and kept as a pattern; a hazard is filled with it.
 * Stroking them for every hazard and frame, clipped or cut to its shape, took
 * the graphics chip longer than all the rest of the picture.
 */
import { TELEGRAPH } from './presenter.ts';

/** Arena units between two stripes along the x axis; they run down to the right at 45 degrees. */
const STEP = 18;
const WIDTH = 2;
const OPACITY = 0.35;

interface Field {
  readonly pattern: CanvasPattern;
  readonly scale: number;
  readonly width: number;
  readonly height: number;
}

/** An empty canvas of `width` by `height` pixels to draw the stripes on; null without a 2D context. */
function newContext(width: number, height: number): CanvasRenderingContext2D | null {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

export class HazardHatch {
  readonly #newContext: typeof newContext;
  #field: Field | null = null;

  constructor(create: typeof newContext = newContext) {
    this.#newContext = create;
  }

  /** Fills the current path of `ctx` with the stripes; they keep their place in the arena when a hazard moves. */
  fill(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const field = this.#fieldFor(ctx, width, height);
    if (field === null) return;
    ctx.save();
    ctx.globalAlpha = OPACITY;
    ctx.fillStyle = field.pattern;
    ctx.fill();
    ctx.restore();
  }

  /** The stripes at the pixel size of `ctx`, drawn anew only when that or the arena changes. */
  #fieldFor(ctx: CanvasRenderingContext2D, width: number, height: number): Field | null {
    const scale = ctx.getTransform().a;
    const kept = this.#field;
    if (kept?.scale === scale && kept.width === width && kept.height === height) return kept;
    const art = this.#newContext(Math.max(1, Math.ceil(width * scale)), Math.max(1, Math.ceil(height * scale)));
    if (art === null) return null;
    art.scale(scale, scale);
    art.strokeStyle = TELEGRAPH;
    art.lineWidth = WIDTH;
    art.beginPath();
    for (let x = -Math.ceil(height / STEP) * STEP; x < width; x += STEP) {
      art.moveTo(x, 0);
      art.lineTo(x + height, height);
    }
    art.stroke();
    const pattern = ctx.createPattern(art.canvas, 'no-repeat');
    if (pattern === null) return null;
    pattern.setTransform({ a: 1 / scale, d: 1 / scale });
    this.#field = { pattern, scale, width, height };
    return this.#field;
  }
}
