import { describe, expect, it } from 'vitest';
import { spawnHazard } from '../../js/modules/combat/spawn.ts';
import { ArenaPresenter } from '../../js/modules/render/arena-presenter.ts';
import { DANGER, TELEGRAPH, type DrawFrame } from '../../js/modules/render/presenter.ts';
import { newWorld } from '../helpers/world.ts';

const noop = (): void => undefined;

function canvasRecorder() {
  const dashes: number[][] = [];
  const strokes: string[] = [];
  const lineWidths: number[] = [];
  const alphaValues: number[] = [];
  const fillStyles: Array<string | CanvasGradient | CanvasPattern> = [];
  let gradients = 0;
  let fills = 0;
  const ctx = {
    save: noop,
    restore: noop,
    beginPath: noop,
    arc: noop,
    rect: noop,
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
  return { ctx, dashes, strokes, lineWidths, alphaValues, fillStyles, get gradients() { return gradients; }, get fills() { return fills; } };
}

function drawBlackHole(age: number) {
  const world = newWorld();
  spawnHazard(world, {
    kind: 'blackHole',
    owner: 1,
    shape: { type: 'circle', x: 320, y: 180, r: 90 },
    telegraph: 0.6,
    active: 3,
    pull: 120,
  }).age = age;
  const rec = canvasRecorder();
  const frame: DrawFrame = {
    ctx: rec.ctx,
    time: 1,
    reducedMotion: false,
    dt: 1 / 60,
    at: (body) => ({ ...body.pos }),
    width: world.config.rules.arena.width,
    height: world.config.rules.arena.height,
  };
  new ArenaPresenter().draw(frame, world);
  return rec;
}

describe('black-hole hazard presentation', () => {
  it('uses a hatched dashed telegraph before the active singularity appears', () => {
    const rec = drawBlackHole(0.59);
    expect(rec.gradients).toBe(0);
    expect(rec.fills).toBe(0);
    expect(rec.strokes).toContain(TELEGRAPH);
    expect(rec.dashes).toContainEqual([10, 8]);
    expect(rec.dashes.at(-1)).toEqual([]);
  });

  it('shows the singularity with a solid danger boundary only while live', () => {
    const rec = drawBlackHole(0.6);
    expect(rec.gradients).toBe(1);
    expect(rec.fills).toBe(1);
    expect(rec.strokes).toContain(DANGER);
    expect(rec.dashes).toContainEqual([]);
    expect(rec.dashes).not.toContainEqual([10, 8]);
  });
});
