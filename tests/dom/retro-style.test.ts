/**
 * @vitest-environment jsdom
 *
 * Retro 8-bit (Stage 9): the arena is drawn on one pixel grid
 * and scaled up without smoothing, its animation moves in whole steps,
 * and every Retro sprite is made at the size it is drawn on that grid.
 */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StylePresenter } from '../../js/modules/app/style-presenter.ts';
import { AssetRegistry } from '../../js/modules/render/asset-registry.ts';
import { Effects } from '../../js/modules/render/effects.ts';
import { arenaFont } from '../../js/modules/render/presenter.ts';
import { Renderer } from '../../js/modules/render/renderer.ts';
import { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import {
  PIXEL_ART_STYLES,
  pixelGridOf,
  type VisualStyleId,
} from '../../shared/visual-styles.ts';
import { loadIndexHtml } from '../helpers/dom-doubles.ts';
import { newWorld } from '../helpers/world.ts';
import { STANDARD_WEAPONS } from '../helpers/ship-look.ts';

beforeEach(() => {
  loadIndexHtml();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

interface Canvas2D {
  readonly canvas: HTMLCanvasElement;
  readonly calls: string[];
  readonly props: Map<PropertyKey, unknown>;
}

/** Gives every canvas its own recording 2D context, with arguments. */
function recordCanvases(): Canvas2D[] {
  const made: Canvas2D[] = [];
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    const calls: string[] = [];
    const props = new Map<PropertyKey, unknown>();
    const proxy: object = new Proxy(
      {},
      {
        get: (_t, key) =>
          props.has(key)
            ? props.get(key)
            : key === 'measureText'
              ? () => ({ width: 10 })
              : (...args: unknown[]) => {
                  calls.push(`${String(key)}(${args.map((a) => (a instanceof HTMLCanvasElement ? 'canvas' : String(a))).join(',')})`);
                  return proxy;
                },
        set: (_t, key, value) => {
          props.set(key, value);
          return true;
        },
      },
    );
    made.push({ canvas: this, calls, props });
    return proxy as CanvasRenderingContext2D;
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ width: 1280, height: 720 }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {
        return undefined;
      }
      disconnect(): void {
        return undefined;
      }
    },
  );
  return made;
}

async function renderOnce(style: VisualStyleId): Promise<Canvas2D[]> {
  const canvases = recordCanvases();
  const sprites = new SpriteCache(new AssetRegistry({}, {}));
  await sprites.load(style);
  const world = newWorld({ startLevel: 3, seed: 5 });
  const renderer = new Renderer(byId('arena', HTMLCanvasElement), sprites, new Effects(), () => ({ hull: '#daa520', decal: null, futuristicDesign: 'white', ...STANDARD_WEAPONS }));
  renderer.render(world, 0.5, 1 / 60);
  renderer.dispose();
  return canvases;
}

describe('the Retro pixel grid', () => {
  it('is the only pixel-art style, two arena units per pixel', () => {
    expect(PIXEL_ART_STYLES).toEqual(['retro']);
    expect(pixelGridOf('retro')).toBe(2);
    expect(pixelGridOf('modern')).toBeNull();
  });

  it('draws the whole arena into a 640 x 360 buffer and scales it up without smoothing', async () => {
    const canvases = await renderOnce('retro');
    const screen = canvases.find((entry) => entry.canvas.id === 'arena');
    const buffer = canvases.find((entry) => entry.canvas.id !== 'arena' && !entry.canvas.matches('.retro-hud-layer, .modern-under-canvas'));
    expect(buffer?.canvas.width).toBe(640);
    expect(buffer?.canvas.height).toBe(360);
    expect(buffer?.calls).toContain('setTransform(0.5,0,0,0.5,0,0)');
    expect(screen?.props.get('imageSmoothingEnabled')).toBe(false);
    expect(buffer?.props.get('imageSmoothingEnabled')).toBe(false);
    expect(screen?.calls.at(-1)).toBe('drawImage(canvas,0,0,1280,720)');
    expect(screen?.calls.filter((c) => !/^(setTransform|clearRect|drawImage)\(/u.test(c))).toEqual([]);
    expect(buffer?.calls.length).toBeGreaterThan(20);
  });

  it('draws a smooth style straight to the screen', async () => {
    const canvases = await renderOnce('modern');
    const screen = canvases.find((entry) => entry.canvas.id === 'arena');
    expect(canvases.filter((entry) => !entry.canvas.matches('.retro-hud-layer, .modern-under-canvas'))).toHaveLength(1);
    expect(screen?.props.has('imageSmoothingEnabled')).toBe(false);
  });

  it('draws arena text at least at the pixel font native size on the grid', () => {
    const ctx = {} as CanvasRenderingContext2D;
    expect(arenaFont({ ctx, time: 0, reducedMotion: false }, 12)).toBe('12px "Press Start 2P", monospace');
    expect(arenaFont({ ctx, time: 0, reducedMotion: false, grid: 2 }, 12)).toBe('16px "Press Start 2P", monospace');
    expect(arenaFont({ ctx, time: 0, reducedMotion: false, grid: 2 }, 20)).toBe('20px "Press Start 2P", monospace');
  });
});

describe('Retro background assets', () => {
  const DIR = join(process.cwd(), 'assets', 'images', 'styles', 'retro', 'background');
  const TILES = join(DIR, 'tiled');
  const OBJECTS = join(DIR, 'spawnable-objects');

  it('ships the complete tiled background and parallax set without legacy flat sprite PNGs', () => {
    const files = readdirSync(TILES).sort();
    expect(files.filter((file) => /^background-layer-extension-tile-\d{2}\.webp$/u.test(file))).toHaveLength(12);
    expect(files.filter((file) => /^parallax_stars_0[1-4]\.webp$/u.test(file))).toHaveLength(4);
    expect(files.filter((file) => /^parallax_gas_0[1-4]\.webp$/u.test(file))).toHaveLength(4);
    expect(files.filter((file) => /^parallax_galaxy_objects_0[1-4]\.webp$/u.test(file))).toHaveLength(4);
    expect(readdirSync(OBJECTS).filter((file) => file.endsWith('.webp'))).toHaveLength(18);
    expect(readdirSync(join(process.cwd(), 'assets', 'images', 'styles', 'retro')).filter((file) => file.endsWith('.png'))).toEqual([]);
  });
});

describe('the style shown', () => {
  it('switches with the style shown', async () => {
    const shown: VisualStyleId[] = [];
    const styles = new StylePresenter({
      sprites: { style: 'retro', load: () => Promise.resolve() },
      root: document.body,
      device: () => 'modern',
      saveDevice: () => undefined,
      saveProfile: () => Promise.resolve(),
      shown: (style) => shown.push(style),
    });
    await styles.account('tourist', false);
    await styles.account('pilot', true);
    expect(shown).toEqual(['retro', 'modern']);
  });
});
