/** Where the pictures of a background layer go, and how the layer is dimmed. */
import { describe, expect, it } from 'vitest';
import type { LayerLook, Picture } from '../../js/modules/ui/background-layers.ts';
import { paintLayer, placePicture } from '../../js/modules/ui/layer-painter.ts';
import { TILE_LOOKS, tileComposition } from '../../js/modules/ui/tile-background.ts';

const LAYER = { width: 900, height: 400 };
const TILE = { base: 'base', stars: 'stars', gas: 'gas', galaxy: null, object: 'object' };

/** A canvas that notes every call with the state it was made in. */
function recorder() {
  const calls: { name: string; args: unknown[]; mode: unknown; alpha: unknown; smoothing: unknown }[] = [];
  const own: Record<string, unknown> = { canvas: { width: LAYER.width, height: LAYER.height } };
  const ctx = new Proxy(own, {
    get: (target, key) => {
      if (typeof key !== 'string' || key in target) return target[String(key)];
      return (...args: unknown[]) => {
        calls.push({ name: key, args, mode: own['globalCompositeOperation'], alpha: own['globalAlpha'], smoothing: own['imageSmoothingQuality'] });
        return { addColorStop: () => undefined };
      };
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls, named: (name: string) => calls.filter((call) => call.name === name) };
}

const imageOf = (side: number): HTMLImageElement => ({ naturalWidth: side, naturalHeight: side }) as unknown as HTMLImageElement;

function paint(pictures: readonly Picture[], look: LayerLook, side = 512) {
  const layer = recorder();
  const spare = recorder();
  paintLayer(layer.ctx, spare.ctx, LAYER, 1, pictures, look, new Map(pictures.map(({ url }) => [url, imageOf(side)])));
  return { layer, spare };
}

describe('placePicture', () => {
  const box = { x: 10, y: 20, width: 300, height: 200 };

  it('covers a box and shares out what is too much', () => {
    expect(placePicture({ fit: 'cover', at: [0.5, 0.5] }, box, { width: 100, height: 100 })).toEqual({ x: 10, y: -30, width: 300, height: 300 });
  });

  it('gives a picture its share of the height, and its place in the room that is left', () => {
    expect(placePicture({ fit: 0.5, at: [0, 1] }, box, { width: 200, height: 100 })).toEqual({ x: 10, y: 120, width: 200, height: 100 });
  });
});

describe('the tiles', () => {
  const composed = (style: 'retro' | 'futuristic') => tileComposition(style, Array.from({ length: 6 }, () => TILE));

  it('leaves a layer of a tile empty where it has no picture', () => {
    const { pictures } = composed('retro');
    expect(pictures.base).toHaveLength(6);
    expect(pictures.galaxy).toHaveLength(0);
  });

  it('lets neighbouring Futuristic tiles overlap and fades only their still picture', () => {
    const { pictures } = composed('futuristic');
    for (const id of ['base', 'stars', 'gas'] as const) {
      const [left, right] = pictures[id].map(({ box }) => box(LAYER));
      expect((left?.x ?? 0) + (left?.width ?? 0), id).toBeGreaterThan((right?.x ?? 0) + 40);
      expect(pictures[id].every(({ fade }) => (fade !== undefined) === (id === 'base')), id).toBe(true);
    }
  });

  it('shows a Retro picture whole, in a square in the middle of its tile', () => {
    const { pictures } = composed('retro');
    expect(pictures.stars[4]?.box(LAYER)).toEqual({ x: 300, y: 150, width: 300, height: 300 });
    expect(pictures.stars[4]?.window).toBeUndefined();
  });

  it('keeps the objects whole and off the edges of their tile', () => {
    for (const style of ['retro', 'futuristic'] as const) {
      for (const { fit, at } of composed(style).pictures.object) {
        expect(fit).toBe(0.5);
        for (const share of at) {
          expect(share).toBeGreaterThanOrEqual(0.15);
          expect(share).toBeLessThanOrEqual(0.85);
        }
      }
    }
  });

  it('fades the base of Futuristic on the spare canvas, then dims the layer', () => {
    const { layer, spare } = paint(composed('futuristic').pictures.base, TILE_LOOKS.futuristic.base);
    expect(spare.named('drawImage')).toHaveLength(6);
    expect(spare.named('fillRect').filter(({ mode }) => mode === 'saturation').map(({ alpha }) => Number(alpha).toFixed(2))).toEqual(Array.from({ length: 6 }, () => '0.30'));
    expect(spare.named('fillRect').filter(({ mode }) => mode === 'destination-in')).toHaveLength(12);
    expect(layer.named('drawImage')).toHaveLength(6);
    expect(layer.named('fillRect').map(({ mode, alpha }) => [mode, Number(alpha).toFixed(2)])).toEqual([['source-atop', '0.56']]);
  });

  it('fades the base of Retro on the spare canvas, then dims the layer', () => {
    const { layer, spare } = paint(composed('retro').pictures.base, TILE_LOOKS.retro.base);
    expect(spare.named('drawImage')).toHaveLength(6);
    expect(spare.named('fillRect').filter(({ mode }) => mode === 'saturation').map(({ alpha }) => Number(alpha).toFixed(2))).toEqual(Array.from({ length: 6 }, () => '0.18'));
    expect(layer.named('fillRect').map(({ mode, alpha }) => [mode, Number(alpha).toFixed(2)])).toEqual([['source-atop', '0.38']]);
  });
});

describe('paintLayer', () => {
  const look: LayerLook = { opacity: 1, brightness: 1, join: 'lighten', blend: 'screen' };
  const picture: Picture = { url: 'p', box: ({ width, height }) => ({ x: 0, y: 0, width, height }), fit: 0.5, at: [0.5, 0] };

  it('repeats a picture across the layer without a gap', () => {
    const { layer } = paint([{ ...picture, repeat: true }], look);
    const lefts = layer.named('drawImage').map(({ args }) => Number(args[1]));
    expect(lefts[0]).toBeLessThanOrEqual(0);
    expect((lefts.at(-1) ?? 0) + 200).toBeGreaterThanOrEqual(LAYER.width);
    for (const [index, left] of lefts.slice(1).entries()) expect(left - (lefts[index] ?? 0)).toBe(200);
  });

  it('keeps small stars sharp, and smooths only what shrinks below half', () => {
    expect(paint([picture], look, 380).layer.named('drawImage')[0]?.smoothing).toBe('low');
    expect(paint([picture], look, 1024).layer.named('drawImage')[0]?.smoothing).toBe('high');
  });

  it('puts the ground of a style under its pictures', () => {
    const { layer } = paint([picture], { ...look, ground: '#080d14' });
    expect(layer.calls.findIndex(({ name }) => name === 'fillRect')).toBeLessThan(layer.calls.findIndex(({ name }) => name === 'drawImage'));
  });
});
