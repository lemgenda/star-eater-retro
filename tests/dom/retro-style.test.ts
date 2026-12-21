/**
 * @vitest-environment jsdom
 *
 * Retro 8-bit (prompt pack Stage 9): the arena is drawn on one pixel grid
 * and scaled up without smoothing, its animation moves in whole steps,
 * every Retro sprite is made at the size it is drawn on that grid, and the
 * sound effects are the synth's chip patches.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SOUND_IDS } from '../../js/modules/config/schemas.ts';
import { loadConfig } from '../../js/modules/config/game-config.ts';
import { EffectPlayer } from '../../js/modules/audio/sfx/effect-player.ts';
import type { SampleBank } from '../../js/modules/audio/sfx/sample-bank.ts';
import { StylePresenter } from '../../js/modules/app/style-presenter.ts';
import { AssetRegistry } from '../../js/modules/render/asset-registry.ts';
import { Effects } from '../../js/modules/render/effects.ts';
import { arenaFont } from '../../js/modules/render/presenter.ts';
import { Renderer } from '../../js/modules/render/renderer.ts';
import { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import {
  CHIP_SOUND_STYLES,
  PIXEL_ART_STYLES,
  pixelGridOf,
  type VisualStyleId,
} from '../../shared/visual-styles.ts';
import { loadIndexHtml } from '../helpers/dom-doubles.ts';
import { newWorld } from '../helpers/world.ts';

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
  const renderer = new Renderer(byId('arena', HTMLCanvasElement), sprites, new Effects(), () => ({ hull: '#daa520', decal: null, futuristicDesign: 'white' }));
  renderer.render(world, 0.5, 1 / 60);
  renderer.dispose();
  return canvases;
}

describe('the Retro pixel grid', () => {
  it('is the only pixel-art style, two arena units per pixel', () => {
    expect(PIXEL_ART_STYLES).toEqual(['retro']);
    expect(pixelGridOf('retro')).toBe(2);
    expect(pixelGridOf('modern')).toBeNull();
    expect(CHIP_SOUND_STYLES).toEqual(['retro']);
  });

  it('draws the whole arena into a 640 x 360 buffer and scales it up without smoothing', async () => {
    const canvases = await renderOnce('retro');
    const screen = canvases.find((entry) => entry.canvas === byId('arena', HTMLCanvasElement));
    const buffer = canvases.find((entry) => entry.canvas.width === 640 && entry.canvas.height === 360);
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
    const screen = canvases.find((entry) => entry.canvas === byId('arena', HTMLCanvasElement));
    expect(screen).toBeDefined();
    expect(screen?.props.has('imageSmoothingEnabled')).toBe(false);
    expect(canvases.some((entry) => entry.canvas.width === 640 && entry.canvas.height === 360)).toBe(false);
  });

  it('draws arena text at least at the pixel font native size on the grid', () => {
    const ctx = {} as CanvasRenderingContext2D;
    expect(arenaFont({ ctx, time: 0, reducedMotion: false }, 12)).toBe('12px "Press Start 2P", monospace');
    expect(arenaFont({ ctx, time: 0, reducedMotion: false, grid: 2 }, 12)).toBe('16px "Press Start 2P", monospace');
    expect(arenaFont({ ctx, time: 0, reducedMotion: false, grid: 2 }, 20)).toBe('20px "Press Start 2P", monospace');
  });
});

describe('Retro sprites', () => {
  const DIR = join(process.cwd(), 'assets', 'images', 'styles', 'retro');
  const pngSize = (file: string): [number, number] => {
    const head = readFileSync(join(DIR, file));
    return [head.readUInt32BE(16), head.readUInt32BE(20)];
  };

  /** The largest size, in arena units, each sprite is drawn at (the presenters' own sizes). */
  function drawSizes(): Map<string, number> {
    const config = loadConfig();
    const sizes = new Map<string, number>();
    const put = (sprite: string, size: number): void => {
      sizes.set(sprite, Math.max(sizes.get(sprite) ?? 0, size));
    };
    for (const e of config.enemiesByIndex) put(e.sprite, e.size);
    for (const b of config.bossOrder) put(b.sprite, b.size);
    put('player-avatar', config.rules.player.size);
    put('player-decal', config.rules.player.size);
    for (const kind of Object.values(config.rules.collectables.kinds)) put(kind.sprite, kind.radius * 2.4);
    const p = config.rules.projectiles;
    put('projectile-burst', p.burstRadius * 2.4);
    put('projectile-meteor', p.meteorRadius * 2.4);
    put('projectile-big-meteor', p.bigMeteorRadius * 2.4);
    return sizes;
  }

  it('are each made at the size they are drawn on the grid, one sprite pixel per cell', () => {
    const grid = pixelGridOf('retro') ?? 0;
    const sizes = drawSizes();
    const files = readdirSync(DIR).filter((f) => f.endsWith('.png'));
    expect(files.length).toBeGreaterThanOrEqual(49);
    for (const file of files) {
      const size = sizes.get(file.replace(/\.png$/u, ''));
      expect(size, file).toBeDefined();
      const cells = Math.max(8, Math.round((size ?? 0) / grid));
      expect(pngSize(file), file).toEqual([cells, cells]);
    }
  });
});

interface FakeNode {
  type?: OscillatorType;
  buffer?: unknown;
}

/** A Web Audio context that records the sources it is asked to make. */
function fakeAudio(): { ctx: BaseAudioContext; made: FakeNode[] } {
  const made: FakeNode[] = [];
  const param = { value: 1, setValueAtTime: () => param, linearRampToValueAtTime: () => param, exponentialRampToValueAtTime: () => param, cancelScheduledValues: () => param };
  const node = (): Record<string, unknown> => ({
    connect: () => undefined,
    disconnect: () => undefined,
    start: () => undefined,
    stop: () => undefined,
    addEventListener: () => undefined,
  });
  const ctx = {
    currentTime: 0,
    sampleRate: 8000,
    createGain: () => ({ ...node(), gain: param }),
    createOscillator: () => {
      const osc: FakeNode = { ...node(), type: 'sine' };
      Object.assign(osc, { frequency: param });
      made.push(osc);
      return osc;
    },
    createBufferSource: () => {
      const src: FakeNode = { ...node() };
      Object.assign(src, { playbackRate: param });
      made.push(src);
      return src;
    },
    createBuffer: () => ({ getChannelData: () => new Float32Array(8) }),
  };
  return { ctx: ctx as unknown as BaseAudioContext, made };
}

describe('Retro sound effects', () => {
  const recording = { duration: 1 };
  const bank = { sample: () => ({ buffer: recording, gain: 1, maxVoices: 2 }) } as unknown as SampleBank;

  it('plays the recordings in a smooth style', () => {
    const { ctx, made } = fakeAudio();
    new EffectPlayer(ctx, {} as AudioNode, bank, 0.08).play('boss-hit');
    expect(made.map((n) => n.buffer)).toEqual([recording]);
  });

  it('plays only chip patches, on square, triangle and noise, in Retro', () => {
    const { ctx, made } = fakeAudio();
    const player = new EffectPlayer(ctx, {} as AudioNode, bank, 0.08);
    player.chip = true;
    for (const id of SOUND_IDS) player.play(id);
    expect(made.some((n) => n.buffer === recording)).toBe(false);
    const waves = new Set(made.filter((n) => n.buffer === undefined).map((n) => n.type));
    expect([...waves].sort()).toEqual(['square', 'triangle']);
  });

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
