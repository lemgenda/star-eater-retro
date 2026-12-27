/**
 * @vitest-environment jsdom
 *
 * The parallax background: the pictures of a level in five layers on one
 * canvas, painted once and only put together in a frame.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { World } from '../../js/modules/world/types.ts';
import { LAYERS, type Composition } from '../../js/modules/ui/background-layers.ts';
import { modernComposition } from '../../js/modules/ui/modern-background.ts';
import { Parallax } from '../../js/modules/ui/parallax.ts';

const SIZE = { width: 1000, height: 500 };
const STYLES = ['retro', 'modern', 'futuristic'] as const;

interface Drawn { readonly canvas: HTMLCanvasElement; readonly source: unknown; readonly args: readonly number[]; readonly blend: string; readonly alpha: number }

/** Everything drawn on any canvas, in order. */
let drawn: Drawn[] = [];
let resize: (size: { width: number; height: number }) => void = () => undefined;
let frames: (() => void)[] = [];
let asked: string[] = [];

beforeEach(() => {
  drawn = [];
  frames = [];
  asked = [];
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    const own: Record<string, unknown> = { canvas: this };
    own['drawImage'] = (source: unknown, ...args: number[]) => {
      drawn.push({ canvas: this, source, args, blend: String(own['globalCompositeOperation']), alpha: Number(own['globalAlpha']) });
    };
    own['createLinearGradient'] = () => ({ addColorStop: () => undefined });
    return new Proxy(own, {
      get: (target, key) => (typeof key === 'string' && key in target ? target[key] : () => undefined),
    }) as unknown as CanvasRenderingContext2D & ImageBitmapRenderingContext & WebGLRenderingContext & WebGL2RenderingContext;
  });
  vi.stubGlobal('ResizeObserver', class {
    constructor(tell: (entries: { contentRect: { width: number; height: number } }[]) => void) {
      resize = (contentRect) => { tell([{ contentRect }]); };
    }
    observe(): void { resize(SIZE); }
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete document.body.dataset['style'];
  document.body.className = '';
});

const settled = async (): Promise<void> => { for (let turn = 0; turn < 20; turn++) await Promise.resolve(); };

/** A background in `style`, with its pictures loaded; `missing` ones cannot be. */
async function backgroundOf(style: string, missing: (url: string) => boolean = () => false): Promise<{ root: HTMLElement; parallax: Parallax; canvas: HTMLCanvasElement }> {
  document.body.dataset['style'] = style;
  const root = document.createElement('div');
  const parallax = new Parallax(root, {
    load: (url) => {
      asked.push(url);
      return Promise.resolve(missing(url) ? null : { url, naturalWidth: 100, naturalHeight: 100 } as unknown as HTMLImageElement);
    },
    nextFrame: (run) => { frames.push(run); },
  });
  await settled();
  const canvas = root.querySelector('canvas');
  if (canvas === null) throw new Error('no canvas');
  return { root, parallax, canvas };
}

const worldAt = (level: number, x = 640, y = 360): World =>
  ({ run: { level }, config: { rules: { arena: { width: 1280, height: 720 } } }, player: { pos: { x, y } } }) as unknown as World;

/** The layers as last put together on the canvas on show. */
const together = (canvas: HTMLCanvasElement): Drawn[] => drawn.filter((entry) => entry.canvas === canvas).slice(-LAYERS.length);

/** How far each layer stands from where it rests, in pixels. */
const shifts = (canvas: HTMLCanvasElement): number[][] => together(canvas).map(({ args }) => [(args[0] ?? 0) + 0.12 * SIZE.width, (args[1] ?? 0) + 0.12 * SIZE.height]);

describe('the parallax background', () => {
  it.each(STYLES)('puts five layers of %s together, the black ones by light only', async (style) => {
    const { root, canvas } = await backgroundOf(style);
    expect(root.dataset['backgroundLevel']).toBe('0');
    expect(together(canvas).map(({ blend }) => blend)).toEqual(['source-over', 'screen', 'screen', 'screen', 'source-over']);
    expect(new Set(together(canvas).map(({ source }) => source)).size).toBe(5);
    const counts = (canvas.dataset['pictures'] ?? '').split(' ').map(Number);
    expect(counts[0]).toBe(6);
    expect(counts[1]).toBe(style === 'modern' ? 2 : 6);
    for (const count of counts) expect(count).toBeGreaterThan(0);
  });

  it('loads the pictures of the style on the page only', async () => {
    const { parallax, canvas } = await backgroundOf('retro');
    expect(asked.every((url) => url.includes('/styles/retro/'))).toBe(true);
    asked = [];
    document.body.dataset['style'] = 'modern';
    parallax.update(null);
    await settled();
    expect(asked.length).toBeGreaterThan(0);
    expect(asked.every((url) => url.includes('/styles/modern/'))).toBe(true);
    expect(frames, 'a new style is there at once').toHaveLength(0);
    // Back in the first style, the level looks as before.
    asked = [];
    const before = canvas.dataset['pictures'];
    document.body.dataset['style'] = 'retro';
    parallax.update(null);
    document.body.dataset['style'] = 'modern';
    parallax.update(null);
    await settled();
    expect(canvas.dataset['pictures']).toBe(before);
  });

  it('moves the layers against the ship, the far ones slowest, and paints none again', async () => {
    const speeds = { retro: [0, 5, 15, 25, 25], modern: [0, 5, 15, 25, 25], futuristic: [0, 5, 13, 25, 25] };
    for (const style of STYLES) {
      const { parallax, canvas } = await backgroundOf(style);
      drawn = [];
      parallax.update(worldAt(0, 1280, 0));
      expect(drawn, style).toHaveLength(5);
      expect(shifts(canvas).slice(1).every(([x, y]) => (x ?? 0) < 0 && (y ?? 0) > 0), style).toBe(true);
      expect(shifts(canvas).map(([x, y]) => [Math.abs(Math.round(x ?? 0)), Math.round(y ?? 0)]), style).toEqual(speeds[style].map((speed) => [speed, speed]));
      parallax.update(worldAt(0, 1280, 0));
      expect(drawn, 'a ship that stands still costs nothing').toHaveLength(5);
    }
  });

  it('stands still with less motion', async () => {
    const { parallax, canvas } = await backgroundOf('futuristic');
    parallax.update(worldAt(0, 1280, 720));
    document.body.classList.add('reduced-motion');
    parallax.update(worldAt(0, 1280, 720));
    for (const [x, y] of shifts(canvas)) expect([Math.round(x ?? 1), Math.round(y ?? 1)]).toEqual([0, 0]);
  });

  it.each(STYLES)('changes %s layer by layer at the start of a level, never all in one frame', async (style) => {
    const { root, parallax } = await backgroundOf(style);
    drawn = [];
    parallax.update(worldAt(7));
    expect(root.dataset['backgroundLevel']).toBe('7');
    await settled();
    const painted = (): number => new Set(drawn.map(({ canvas }) => canvas).filter((canvas) => canvas.className === '')).size;
    let layers = 0;
    let steps = 0;
    for (; steps < 40; steps++) {
      // The base of Futuristic goes over a spare canvas.
      expect(painted()).toBeLessThanOrEqual(2);
      layers += Math.min(1, painted());
      drawn = [];
      const run = frames.shift();
      if (run === undefined) break;
      run();
    }
    expect(layers).toBe(5);
    expect(steps).toBeGreaterThan(8);
  });

  it('drops the pictures of a level that is over before they are loaded', async () => {
    const { parallax, canvas } = await backgroundOf('retro');
    parallax.update(worldAt(1));
    parallax.update(worldAt(2));
    await settled();
    expect(frames).toHaveLength(1);
    parallax.update(worldAt(3));
    frames.shift()?.();
    expect(frames, 'level 2 stops when level 3 comes').toHaveLength(0);
    await settled();
    expect(frames).toHaveLength(1);
    expect(together(canvas)).toHaveLength(5);
  });

  it('leaves out a picture that cannot be loaded', async () => {
    const { canvas } = await backgroundOf('retro', (url) => url.includes('stars'));
    expect(canvas.dataset['pictures']).toMatch(/^6 0 /u);
    expect(together(canvas)).toHaveLength(5);
  });

  it('has the size of its room, in whole pixels, and paints anew for another one', async () => {
    const { canvas } = await backgroundOf('retro');
    expect([canvas.width, canvas.height, canvas.style.width]).toEqual([1000, 500, '1000px']);
    drawn = [];
    resize({ width: 800.4, height: 450 });
    expect([canvas.width, canvas.height, canvas.style.width]).toEqual([800, 450, '800px']);
    expect(drawn.length).toBeGreaterThan(15);
    drawn = [];
    resize({ width: 800.4, height: 450 });
    resize({ width: 0, height: 0 });
    expect(drawn).toHaveLength(0);
    // The pictures are not sharper than this.
    resize({ width: 3840, height: 2160 });
    expect(canvas.width).toBe(1920);
  });
});

describe('the pictures of Modern', () => {
  const urls = (composition: Composition, layer: (typeof LAYERS)[number]): string[] => composition.pictures[layer].map(({ url }) => url);

  it('shows six different base pictures, each whole', () => {
    const composition = modernComposition(() => 0.4);
    expect(new Set(urls(composition, 'base')).size).toBe(6);
    expect(composition.pictures.base.map(({ at }) => at)).toEqual([[0.08, 0], [0.5, 0], [0.92, 0], [0.08, 1], [0.5, 1], [0.92, 1]]);
    // A cropped picture ends in a straight line across the arena.
    for (const layer of LAYERS) {
      for (const { fit, window, fade } of composition.pictures[layer]) {
        expect(fit).toBeLessThan(1);
        expect([window, fade]).toEqual([undefined, undefined]);
      }
    }
  });

  it('keeps gas, a galaxy and an object even when the random picks leave out every cell', () => {
    for (const roll of [0, 0.5, 0.99]) {
      const composition = modernComposition(() => roll);
      for (const layer of ['gas', 'galaxy', 'object'] as const) expect(urls(composition, layer).length, layer).toBeGreaterThan(0);
      expect(urls(composition, 'object')).toHaveLength(urls(composition, 'galaxy').length);
      for (const { url, at } of composition.pictures.object) {
        expect(url).toMatch(/styles\/modern\/background\/spawnable-objects\/[a-z-]+\.webp/u);
        for (const share of at) {
          expect(share).toBeGreaterThan(0.04);
          expect(share).toBeLessThan(0.96);
        }
      }
    }
  });
});
