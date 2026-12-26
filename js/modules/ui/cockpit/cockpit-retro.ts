/**
 * The cockpit in the Retro style: the same shapes as pixels on a small canvas
 * that CSS enlarges. Two colours of an area mix by a pattern of dots, as on
 * the machines of the time, never by a gradient.
 */
import { COCKPIT_SHAPES, SIDE_GLASS, type Point, type Shape, type SideScreen, type Tone } from './cockpit-shapes.ts';

type Rgb = readonly [number, number, number];
/** The upper colour, and the lower one when the area changes from one to the other. */
const COLOURS: Readonly<Record<Tone, readonly [string, string?]>> = {
  hull: ['#0a0d28'], roof: ['#1a2260', '#10143c'], post: ['#2a3690', '#161d56'], sill: ['#2a3690', '#10143c'], frame: ['#6070b8', '#2a3690'],
  innerFrame: ['#a8b4e8', '#4a5ab0'], glass: ['#000000'], star: ['#ffffff'], planet: ['#ff7a3c', '#8c1f4a'], bezel: ['#3444a4', '#161d56'],
  innerBezel: ['#0a0d28'], mapScreen: ['#00102c', '#002050'], pilotScreen: ['#141000', '#2a2000'], orbit: ['#0078d8'], sun: ['#ffd700'],
  nodeWhite: ['#ffffff'], nodeRed: ['#ff3b4e'], nodeBlue: ['#35d6ff'], grid: ['#584400'], mark: ['#ffd700'], hinge: ['#c8d0f8', '#6070b8'],
  ledge: ['#7c8cd0', '#3444a4'], plate: ['#05060f'], side: ['#2a3690', '#10143c'], panel: ['#3a4ab0', '#222c78'], front: ['#2e3c9c', '#1a2260'],
  lowerFront: ['#2a3690', '#141a50'], foot: ['#0a0d28'], edge: ['#05060f'], stickEdge: ['#05060f'], rim: ['#e0e6ff'], mapRim: ['#35a8ff'],
  pilotRim: ['#c89800'], stick: ['#30343f', '#14161e'], grip: ['#5a6070', '#262a34'], hat: ['#a8b0c0'], red: ['#ff2038'], green: ['#3dff5a'],
  blue: ['#35b0ff'], off: ['#161d56'], bolt: ['#a8b4e8'],
};
const LIT: Readonly<Record<SideScreen, { readonly glow: string; readonly rim: string }>> = {
  map: { glow: '#1c7cff', rim: '#8fd8ff' },
  pilot: { glow: '#d8a000', rim: '#ffe45c' },
};
const PLANET_RING = '#ffd700';
/** How much of a lit screen the glow covers. */
const GLOW = 0.3;
/** The 4 by 4 threshold pattern (Bayer). */
const DOTS = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;

const rgb = (hex: string): Rgb => [Number.parseInt(hex.slice(1, 3), 16), Number.parseInt(hex.slice(3, 5), 16), Number.parseInt(hex.slice(5, 7), 16)];
/** 0 to 1: the share of colour at which this pixel changes over. */
const threshold = (x: number, y: number): number => ((DOTS[(y & 3) * 4 + (x & 3)] ?? 0) + 0.5) / 16;

export interface RetroView {
  /** The size of the canvas in its own pixels. */
  readonly width: number;
  readonly height: number;
  /** From units of the picture to pixels of the canvas. */
  readonly place: (point: Point) => Point;
}

/** The pixels of the cockpit, with the light of the screen whose page is open. */
export class RetroRaster {
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  readonly #view: RetroView;

  constructor(view: RetroView, lit: SideScreen | null) {
    this.#view = view;
    this.data = new Uint8ClampedArray(view.width * view.height * 4);
    for (const shape of COCKPIT_SHAPES) this.#draw(shape);
    if (lit !== null) this.#light(lit);
  }

  #put(x: number, y: number, colour: Rgb): void {
    if (x < 0 || y < 0 || x >= this.#view.width || y >= this.#view.height) return;
    // Written one by one: a list for each pixel would cost more than the painting.
    const at = (y * this.#view.width + x) * 4;
    this.data[at] = colour[0];
    this.data[at + 1] = colour[1];
    this.data[at + 2] = colour[2];
    this.data[at + 3] = 255;
  }

  /** Fill row by row; `paint` gets the way down the area, 0 to 1. */
  #area(points: readonly Point[], paint: (x: number, y: number, down: number) => void): void {
    const corners = points.map(this.#view.place);
    const ys = corners.map((p) => p[1]);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    for (let y = Math.max(0, Math.floor(top)); y <= Math.min(this.#view.height - 1, bottom); y++) {
      const middle = y + 0.5;
      const cuts: number[] = [];
      for (const [i, a] of corners.entries()) {
        const b = corners[(i + 1) % corners.length] ?? a;
        if (a[1] <= middle !== b[1] <= middle) cuts.push(a[0] + ((middle - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) {
        const end = Math.min(this.#view.width, Math.round(cuts[i + 1] ?? 0));
        for (let x = Math.max(0, Math.round(cuts[i] ?? 0)); x < end; x++) paint(x, y, (y - top) / (bottom - top));
      }
    }
  }

  #line(points: readonly Point[], colour: Rgb): void {
    const corners = points.map(this.#view.place);
    for (const [i, [bx, by]] of corners.entries()) {
      const from = corners[i - 1];
      if (from === undefined) continue;
      const [ax, ay] = from;
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
      for (let k = 0; k <= steps; k++) this.#put(Math.floor(ax + ((bx - ax) * k) / steps), Math.floor(ay + ((by - ay) * k) / steps), colour);
    }
  }

  #closed(points: readonly Point[], colour: Rgb): void {
    this.#line([...points, ...points.slice(0, 1)], colour);
  }

  #draw(shape: Shape): void {
    const [upperHex, lowerHex] = COLOURS[shape.tone];
    const upper = rgb(upperHex);
    const lower = lowerHex === undefined ? upper : rgb(lowerHex);
    switch (shape.type) {
      case 'area':
        this.#area(shape.points, (x, y, down) => {
          this.#put(x, y, down > threshold(x, y) ? lower : upper);
        });
        if (shape.edge !== undefined) this.#closed(shape.points, rgb(COLOURS[shape.edge][0]));
        return;
      case 'line':
        this.#line(shape.points, upper);
        return;
      case 'star': {
        const [px, py] = this.#view.place(shape.at);
        const x = Math.floor(px);
        const y = Math.floor(py);
        const rays = shape.bright ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 0]];
        for (const [dx = 0, dy = 0] of rays) this.#put(x + dx, y + dy, upper);
        return;
      }
      case 'oval':
        this.#oval(shape, upper);
        return;
      case 'planet':
        this.#planet(shape.at, shape.radius, upper, lower);
        return;
    }
  }

  #oval(shape: Extract<Shape, { type: 'oval' }>, colour: Rgb): void {
    const [x, y] = this.#view.place(shape.at);
    const [right, bottom] = this.#view.place([shape.at[0] + shape.rx, shape.at[1] + shape.ry]);
    if (!shape.filled) {
      const steps = 720;
      for (let k = 0; k < steps; k++) {
        const angle = (k / steps) * Math.PI * 2;
        this.#put(Math.round(x + (right - x) * Math.cos(angle)), Math.round(y + (bottom - y) * Math.sin(angle)), colour);
      }
      return;
    }
    // A small lamp is round in pixels, whatever the picture is stretched to.
    const r = Math.max(1, Math.round(Math.min(right - x, bottom - y)));
    this.#disc(Math.round(x), Math.round(y), r, r * r + r * 0.8, () => colour);
  }

  #disc(x: number, y: number, r: number, limit: number, colour: (dx: number, dy: number) => Rgb): void {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= limit) this.#put(x + dx, y + dy, colour(dx, dy));
    }
  }

  #planet(at: Point, radius: number, light: Rgb, dark: Rgb): void {
    const [px, py] = this.#view.place(at);
    const x = Math.round(px);
    const y = Math.round(py);
    const r = Math.max(1, Math.round(Math.abs(this.#view.place([at[0], at[1] + radius])[1] - py)));
    this.#disc(x, y, r, r * r, (dx, dy) => ((dx + dy) / r / 2.6 + 0.5 > threshold(x + dx, y + dy) ? dark : light));
    const ring = rgb(PLANET_RING);
    this.#line([[at[0] - 100, at[1] + 34], [at[0] + 100, at[1] - 34]], ring);
    this.#line([[at[0] - 92, at[1] + 36], [at[0] + 92, at[1] - 28]], ring);
  }

  #light(side: SideScreen): void {
    const glass = SIDE_GLASS[side];
    const glow = rgb(LIT[side].glow);
    this.#area(glass, (x, y) => {
      if (threshold(x, y) < GLOW) this.#put(x, y, glow);
    });
    const rim = rgb(LIT[side].rim);
    for (const shift of [0, 3, -3]) this.#closed(glass.map(([x, y]) => [x + shift, y] as const), rim);
  }
}

export function paintRetroCockpit(canvas: HTMLCanvasElement, view: RetroView, lit: SideScreen | null): void {
  canvas.width = view.width;
  canvas.height = view.height;
  const ctx = canvas.getContext('2d');
  if (ctx === null) return;
  ctx.putImageData(new ImageData(new RetroRaster(view, lit).data, view.width, view.height), 0, 0);
}
