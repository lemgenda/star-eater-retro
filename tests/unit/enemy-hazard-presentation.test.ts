import { describe, expect, it, vi } from 'vitest';
import { spawnHazard } from '../../js/modules/combat/spawn.ts';
import { ArenaPresenter } from '../../js/modules/render/arena-presenter.ts';
import { HazardHatch } from '../../js/modules/render/hazard-hatch.ts';
import { DANGER, TELEGRAPH, type DrawFrame } from '../../js/modules/render/presenter.ts';
import type { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import type { HazardKind, HazardShape } from '../../js/modules/world/types.ts';
import { newWorld } from '../helpers/world.ts';

const noop = (): void => undefined;

function canvasRecorder() {
  const dashes: number[][] = [];
  const strokes: string[] = [];
  const fillStyles: (string | CanvasGradient | CanvasPattern)[] = [];
  const lineWidths: number[] = [];
  const alphaValues: number[] = [];
  const arcs: unknown[][] = [];
  const rects: unknown[][] = [];
  const fillRects: unknown[][] = [];
  let gradients = 0;
  let fills = 0;
  const ctx = {
    save: noop,
    restore: noop,
    beginPath: noop,
    arc: (...args: unknown[]) => { arcs.push(args); },
    rect: (...args: unknown[]) => { rects.push(args); },
    fillRect: (...args: unknown[]) => { fillRects.push(args); },
    clip: noop,
    moveTo: noop,
    lineTo: noop,
    stroke: noop,
    fill: () => { fills += 1; },
    setLineDash: (value: number[]) => { dashes.push([...value]); },
    createRadialGradient: () => {
      gradients += 1;
      return { addColorStop: noop };
    },
    set strokeStyle(value: string) { strokes.push(value); },
    set lineWidth(value: number) { lineWidths.push(value); },
    set globalAlpha(value: number) { alphaValues.push(value); },
    set fillStyle(value: string | CanvasGradient | CanvasPattern) { fillStyles.push(value); },
  } as unknown as CanvasRenderingContext2D;
  return {
    ctx, dashes, strokes, fillStyles, arcs, rects, fillRects, lineWidths, alphaValues,
    get gradients() { return gradients; },
    get fills() { return fills; },
  };
}

function drawHazard(kind: HazardKind, shape: HazardShape, age: number, inPage = false) {
  const world = newWorld();
  spawnHazard(world, {
    kind,
    owner: 1,
    shape,
    telegraph: 0.6,
    active: 3,
    pull: 120,
  }).age = age;
  const rec = canvasRecorder();
  const hatch = new HazardHatch(() => null);
  const hatched = vi.spyOn(hatch, 'fill').mockReturnValue(undefined);
  const frame: DrawFrame = {
    ctx: rec.ctx,
    time: 1,
    reducedMotion: false,
    dt: 1 / 60,
    at: (body) => ({ ...body.pos }),
    width: world.config.rules.arena.width,
    height: world.config.rules.arena.height,
  };
  new ArenaPresenter({ style: inPage ? 'modern' : 'retro', image: () => null } as unknown as SpriteCache, () => false, () => inPage, hatch).draw(frame, world);
  return Object.assign(rec, { hatched: hatched.mock.calls.length });
}

describe('black-hole hazard presentation', () => {
  const shape: HazardShape = { type: 'circle', x: 320, y: 180, r: 90 };

  it('uses a hatched dashed telegraph before the active singularity appears', () => {
    const rec = drawHazard('blackHole', shape, 0.59);
    expect(rec.hatched).toBe(1);
    expect(rec.gradients).toBe(0);
    expect(rec.fills).toBe(0);
    expect(rec.strokes).toContain(TELEGRAPH);
    expect(rec.dashes).toContainEqual([10, 8]);
    expect(rec.dashes.at(-1)).toEqual([]);
  });

  it('shows the singularity with a solid danger boundary only while live', () => {
    const rec = drawHazard('blackHole', shape, 0.6);
    expect(rec.hatched).toBe(0);
    expect(rec.gradients).toBe(1);
    expect(rec.fills).toBe(1);
    expect(rec.strokes).toContain(DANGER);
    expect(rec.dashes).toContainEqual([]);
    expect(rec.dashes).not.toContainEqual([10, 8]);
  });
});

describe('hazards of Modern', () => {
  const shape: HazardShape = { type: 'circle', x: 320, y: 180, r: 90 };

  it('leaves the light of a black hole to the page and keeps its boundary', () => {
    const rec = drawHazard('blackHole', shape, 0.6, true);
    expect(rec.gradients).toBe(0);
    expect(rec.fills).toBe(0);
    expect(rec.strokes).toContain(DANGER);
  });

  it('still fills every other hazard', () => {
    expect(drawHazard('toxicCloud', shape, 0.6, true).fills).toBe(1);
  });
});

describe('boss hazard presentation matrix', () => {
  const fixtures: { kind: HazardKind; shape: HazardShape; fill: string; pathCount: number }[] = [
    { kind: 'orbital', shape: { type: 'rect', x: 200, y: 0, w: 80, h: 720 }, fill: 'rgba(255, 51, 85, 0.45)', pathCount: 1 },
    { kind: 'laserLane', shape: { type: 'rect', x: 300, y: 0, w: 40, h: 720 }, fill: 'rgba(255, 51, 85, 0.45)', pathCount: 1 },
    { kind: 'tentacle', shape: { type: 'rect', x: 0, y: 0, w: 60, h: 720 }, fill: 'rgba(255, 51, 85, 0.45)', pathCount: 1 },
    { kind: 'sweep', shape: { type: 'band', y: 360, h: 24, gapX: 500, gapW: 120 }, fill: 'rgba(255, 51, 85, 0.45)', pathCount: 2 },
    { kind: 'toxicCloud', shape: { type: 'circle', x: 320, y: 180, r: 90 }, fill: 'rgba(120, 255, 80, 0.35)', pathCount: 1 },
    { kind: 'acidDrop', shape: { type: 'circle', x: 320, y: 180, r: 24 }, fill: 'rgba(120, 255, 80, 0.35)', pathCount: 1 },
    { kind: 'voidBlast', shape: { type: 'circle', x: 320, y: 180, r: 120 }, fill: 'rgba(255, 51, 85, 0.45)', pathCount: 1 },
  ];

  it.each(fixtures)('$kind uses the expected telegraph geometry and live treatment', ({ kind, shape, fill, pathCount }) => {
    const telegraph = drawHazard(kind, shape, 0.59);
    expect(telegraph.hatched).toBe(1);
    expect(telegraph.gradients).toBe(0);
    expect(telegraph.fills).toBe(0);
    expect(telegraph.strokes).toContain(TELEGRAPH);
    expect(telegraph.dashes).toContainEqual([10, 8]);
    expect(telegraph.dashes.at(-1)).toEqual([]);
    expect(telegraph.arcs.length + telegraph.rects.length).toBe(pathCount * 2);
    expect(telegraph.fillRects.length).toBe(kind === 'sweep' ? 1 : 0);

    const live = drawHazard(kind, shape, 0.6);
    expect(live.hatched).toBe(0);
    expect(live.gradients).toBe(0);
    expect(live.fills).toBe(1);
    expect(live.strokes).toContain(DANGER);
    expect(live.dashes).toContainEqual([]);
    expect(live.dashes).not.toContainEqual([10, 8]);
    expect(live.fillStyles).toContain(fill);
    expect(live.arcs.length + live.rects.length).toBe(pathCount * 2);
    expect(live.fillRects).toHaveLength(0);
  });
});
