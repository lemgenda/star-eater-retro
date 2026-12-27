/** The stripes of a warning are drawn once; every frame after that only fills shapes with them. */
import { describe, expect, it, vi } from 'vitest';
import { spawnHazard } from '../../js/modules/combat/spawn.ts';
import { ArenaPresenter } from '../../js/modules/render/arena-presenter.ts';
import { HazardHatch } from '../../js/modules/render/hazard-hatch.ts';
import type { DrawFrame } from '../../js/modules/render/presenter.ts';
import type { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import { newWorld } from '../helpers/world.ts';

function recorder(scale = 1) {
  const calls: Record<string, number> = {};
  const view = { scale };
  const lines: { from: number[]; to: number[] }[] = [];
  const fills: { style: unknown; alpha: number }[] = [];
  const count = (name: string) => (): void => { calls[name] = (calls[name] ?? 0) + 1; };
  const pattern = { setTransform: vi.fn() };
  const ctx = {
    canvas: {}, globalAlpha: 1, fillStyle: '' as unknown,
    ...Object.fromEntries(['save', 'restore', 'beginPath', 'stroke', 'clip', 'arc', 'rect', 'fillRect', 'setLineDash', 'scale'].map((name) => [name, count(name)])),
    moveTo: (x: number, y: number) => { lines.push({ from: [x, y], to: [] }); },
    lineTo: (x: number, y: number) => { lines.at(-1)?.to.push(x, y); },
    getTransform: () => ({ a: view.scale }),
    createPattern: () => { count('createPattern')(); return pattern; },
    fill() { fills.push({ style: this.fillStyle, alpha: this.globalAlpha }); },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls, lines, fills, pattern, view };
}

describe('HazardHatch', () => {
  it('draws diagonals 18 units apart once, and only fills afterwards', () => {
    const art = recorder();
    const create = vi.fn(() => art.ctx);
    const hatch = new HazardHatch(create);
    const { ctx, calls, fills, pattern } = recorder(1.5);
    for (let frame = 0; frame < 60; frame++) hatch.fill(ctx, 1280, 720);
    expect(create).toHaveBeenCalledExactlyOnceWith(1920, 1080);
    expect(calls['createPattern']).toBe(1);
    expect(calls['stroke']).toBeUndefined();
    expect(pattern.setTransform).toHaveBeenCalledExactlyOnceWith({ a: 1 / 1.5, d: 1 / 1.5 });
    expect(fills).toHaveLength(60);
    expect(fills[59]).toEqual({ style: pattern, alpha: 0.35 });
    expect(art.calls['stroke']).toBe(1);
    expect(art.lines).toContainEqual({ from: [0, 0], to: [720, 720] });
    expect(art.lines[1]?.from[0]).toBe((art.lines[0]?.from[0] ?? 0) + 18);
    // The first starts left of the lower left corner, the last at the right edge.
    expect(art.lines[0]?.from[0]).toBeLessThanOrEqual(-720);
    expect(art.lines.at(-1)?.from[0]).toBeGreaterThanOrEqual(1280 - 18);
  });

  it('draws them anew when the window changes the size of the arena', () => {
    const create = vi.fn(() => recorder().ctx);
    const hatch = new HazardHatch(create);
    const { ctx, view } = recorder(1);
    hatch.fill(ctx, 1280, 720);
    view.scale = 2;
    hatch.fill(ctx, 1280, 720);
    expect(create.mock.calls).toEqual([[1280, 720], [2560, 1440]]);
  });

  it('leaves the warning to its dashed edge where no canvas can be made', () => {
    const { ctx, fills } = recorder();
    new HazardHatch(() => null).fill(ctx, 1280, 720);
    expect(fills).toHaveLength(0);
  });
});

describe('many boss warnings at once', () => {
  it('strokes one edge for each and clips none', () => {
    const world = newWorld();
    for (let x = 0; x < 24; x++) {
      spawnHazard(world, { kind: 'acidDrop', owner: 1, shape: { type: 'circle', x: x * 50, y: 300, r: 30 }, telegraph: 1, active: 1 }).age = 0.5;
    }
    const { ctx, calls, fills } = recorder();
    const frame: DrawFrame = { ctx, time: 1, reducedMotion: false, dt: 1 / 60, at: (body) => ({ ...body.pos }), width: 1280, height: 720 };
    new ArenaPresenter({ style: 'retro', image: () => null } as unknown as SpriteCache, undefined, undefined, new HazardHatch(() => recorder().ctx)).draw(frame, world);
    expect(fills).toHaveLength(24);
    expect(calls['stroke']).toBe(24);
    expect(calls['clip']).toBeUndefined();
  });
});
