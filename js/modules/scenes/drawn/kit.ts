/**
 * The brush of the drawn scenes: flat shapes with an ink outline on a stage
 * of 640 x 360, the same for Modern and Retro. Every shape follows from the
 * time alone, so a scene looks the same each time it plays.
 */

export const STAGE = { width: 640, height: 360 } as const;
export const INK = '#080616';
/** The outline of a shape, in stage units. */
const OUTLINE = 1.5;

/** Points of a shape: `x y x y ...`, as numbers or as text. */
export type Points = string | readonly number[];
/** Draws one moment of a scene; `t` is in seconds. */
export type Painter = (k: Kit, t: number) => void;
/** What a helper draws inside a place or a fade. */
type Draw = () => unknown;

/** A number from 0 to 1 that is always the same for the same `i` and `seed`. */
export function rnd(i: number, seed: number): number {
  const v = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export const clamp = (v: number, low = 0, high = 1): number => Math.max(low, Math.min(high, v));
/** 0 before `from`, 1 after `to`, and even between them. */
export const ramp = (t: number, from: number, to: number): number => clamp((t - from) / (to - from));
export const ease = (v: number): number => v * v * (3 - 2 * v);
export const mix = (from: number, to: number, v: number): number => from + (to - from) * v;
/** A table of numbers whose rows keep their length for the compiler. */
export const rows = <const T extends readonly (readonly unknown[])[]>(table: T): T => table;
/** An item of a list that wraps around. */
export function pick<T>(list: readonly T[], i: number): T {
  const item = list[i % list.length];
  if (item === undefined) throw new RangeError(`Nothing at ${i} of ${list.length}`);
  return item;
}

const parsed = new Map<string, readonly number[]>();

function numbers(points: Points): readonly number[] {
  if (typeof points !== 'string') return points;
  let list = parsed.get(points);
  if (list === undefined) {
    list = points.split(' ').map(Number);
    parsed.set(points, list);
  }
  return list;
}

export class Kit {
  readonly ctx: CanvasRenderingContext2D;
  readonly #outline: number;

  constructor(ctx: CanvasRenderingContext2D, outline = OUTLINE) {
    this.ctx = ctx;
    this.#outline = outline;
  }

  #trace(points: Points): void {
    const list = numbers(points);
    this.ctx.beginPath();
    for (let i = 0; i + 1 < list.length; i += 2) this.ctx.lineTo(list[i] ?? 0, list[i + 1] ?? 0);
  }

  /** A filled shape; `ink` is the strength of its outline, 0 for none. */
  poly(color: string, points: Points, ink = 1): void {
    const { ctx } = this;
    this.#trace(points);
    ctx.closePath();
    ctx.fillStyle = color;
    if (ink > 0) {
      ctx.lineWidth = this.#outline * 2 * ink;
      ctx.strokeStyle = INK;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
    ctx.fill();
  }

  /** A filled circle, or an ellipse when `ry` differs. */
  oval(color: string, x: number, y: number, r: number, ink = 0, ry = r): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
    if (ink > 0) {
      ctx.lineWidth = this.#outline * 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.fill();
  }

  line(color: string, width: number, points: Points): void {
    const { ctx } = this;
    this.#trace(points);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  /** Draw with this much of the present opacity. */
  fade(opacity: number, draw: Draw): void {
    const before = this.ctx.globalAlpha;
    this.ctx.globalAlpha = before * clamp(opacity);
    draw();
    this.ctx.globalAlpha = before;
  }

  /** Draw at a place, with a size and a turn of its own. */
  place(x: number, y: number, size: number, turn: number, draw: Draw): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.scale(size, size);
    draw();
    ctx.restore();
  }

  /** Fill the whole stage, also where a shake shows its edge. */
  cover(color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(-40, -40, STAGE.width + 80, STAGE.height + 80);
  }

  star(color: string, x: number, y: number, r: number, spikes: number, inner: number, turn = 0): void {
    const points: number[] = [];
    for (let i = 0; i < spikes * 2; i++) {
      const angle = turn + i * Math.PI / spikes;
      const reach = i % 2 === 0 ? r : r * inner;
      points.push(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
    }
    this.poly(color, points, 0);
  }

  glow(color: string, x: number, y: number, r: number): void {
    for (const [opacity, size] of rows([[0.16, 1], [0.22, 0.66], [0.35, 0.4]])) {
      this.fade(opacity, () => { this.oval(color, x, y, r * size); });
    }
  }

  bolt(x1: number, y1: number, x2: number, y2: number, seed: number, width = 2): void {
    const points = [x1, y1];
    for (let i = 1; i < 7; i++) {
      points.push(mix(x1, x2, i / 7) + (rnd(i, seed) - 0.5) * 22, mix(y1, y2, i / 7) + (rnd(i, seed + 9) - 0.5) * 22);
    }
    points.push(x2, y2);
    this.fade(0.35, () => { this.line('#2f8cff', width * 4, points); });
    this.line('#7fd0ff', width * 1.8, points);
    this.line('#f2fdff', width * 0.8, points);
  }

  /** An explosion; `k` runs from 0 to 1. */
  blast(x: number, y: number, r: number, k: number): void {
    if (k <= 0 || k >= 1) return;
    const size = r * (0.35 + 0.65 * Math.sqrt(k));
    if (k < 0.75) {
      this.star('#e2482d', x, y, size * 1.15, 9, 0.62, k * 0.6);
      this.star('#ff9a2e', x, y, size * 0.86, 8, 0.6, 1 - k);
      this.star('#ffd23f', x, y, size * 0.56 * (1 - k * 0.6), 7, 0.6, k);
      this.oval('#fff3b0', x, y, size * 0.26 * (1 - k));
    }
    for (let i = 0; i < 7; i++) {
      const angle = i * 0.9 + x;
      const reach = size * (0.45 + 0.5 * k);
      this.fade(k < 0.45 ? 0 : 1.3 * (1 - k), () => {
        this.oval(i % 2 === 0 ? '#2a2640' : '#3a3550', x + Math.cos(angle) * reach * 0.7, y + Math.sin(angle) * reach * 0.6 - k * 8, size * 0.34);
      });
    }
    for (let i = 0; i < 9; i++) {
      const angle = i * 0.7 + y;
      const reach = r * (0.6 + 1.1 * k);
      this.fade(1 - k, () => {
        this.line('#ffb04a', 1.6, [
          x + Math.cos(angle) * reach, y + Math.sin(angle) * reach,
          x + Math.cos(angle) * reach * 1.14, y + Math.sin(angle) * reach * 1.14,
        ]);
      });
    }
  }

  /** Puffs that rise from a place and drift by `dx`, `dy`. */
  smoke(x: number, y: number, t: number, puffs: number, dark: string, light: string, size = 12, dx = 10, dy = -40): void {
    for (let i = 0; i < puffs; i++) {
      const k = ((t * 0.28 + i / puffs) % 1 + 1) % 1;
      this.fade(0.85 * (1 - k) * Math.min(1, k * 6), () => {
        this.oval(i % 2 === 0 ? light : dark, x + dx * k + Math.sin(i * 2 + t) * 4 * k, y + dy * k, size * (0.35 + k));
      });
    }
  }

  /** Deep space: flat bands of colour and drifting stars. */
  space(base: string, bands: readonly string[], t: number, seed: number): void {
    this.cover(base);
    for (let i = 0; i < 9; i++) {
      this.fade(0.5, () => {
        this.oval(pick(bands, i), rnd(i, seed) * 640 - t * 3, rnd(i, seed + 1) * 330, 90 + rnd(i, seed + 2) * 110, 0, 10 + rnd(i, seed + 3) * 20);
      });
    }
    for (let i = 0; i < 70; i++) {
      const near = rnd(i, seed + 5);
      this.fade(0.45 + 0.5 * Math.abs(Math.sin(t * 1.5 + i)), () => {
        this.oval(i % 9 === 0 ? '#ffd9f1' : '#cfd8ff', (rnd(i, seed + 6) * 700 - t * (4 + near * 8) + 700) % 700 - 30, rnd(i, seed + 7) * 360, 0.5 + near * 0.9);
      });
    }
  }
}
