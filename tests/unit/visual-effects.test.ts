import { describe, expect, it } from 'vitest';
import { Effects, WRECK_TIME } from '../../js/modules/render/effects.ts';
import { Exhaust, flameColor, type ExhaustSource } from '../../js/modules/render/exhaust.ts';
import { flashAlpha } from '../../js/modules/render/overlay-presenter.ts';
import { drawBeamSegment, drawPlayerShot, ionPulseRing } from '../../js/modules/render/ship-module-painter.ts';

const source = (thrust: number): ExhaustSource => ({
  pos: { x: 100, y: 100 },
  vel: { x: 50, y: 0 },
  facing: 0,
  thrust,
  nozzle: 20,
  gravity: { x: 0, y: 40 },
});

describe('thruster flame', () => {
  it('emits nothing without thrust', () => {
    const e = new Exhaust();
    e.update(source(0), 0.1);
    expect(e.particles).toHaveLength(0);
  });

  it('puffs on ignition and keeps burning in proportion to thrust', () => {
    const full = new Exhaust();
    const half = new Exhaust();
    full.update(source(1), 1 / 60);
    expect(full.particles.length).toBeGreaterThan(10);
    for (let i = 0; i < 30; i++) {
      full.update(source(1), 1 / 60);
      half.update(source(0.5), 1 / 60);
    }
    expect(full.particles.length).toBeGreaterThan(half.particles.length);
  });

  it('leaves the nozzle behind the ship, carrying the ship velocity backward', () => {
    const e = new Exhaust();
    e.update(source(1), 1 / 120);
    for (const p of e.particles) {
      expect(p.x).toBeLessThan(100);
      expect(p.vx).toBeLessThan(50);
    }
  });

  it('cools from white to red and burns out', () => {
    expect(flameColor(1)).toBe('#fff6c8');
    expect(flameColor(0.1)).toBe('#d6332a');
    const e = new Exhaust();
    e.update(source(1), 1 / 60);
    e.update(null, 1);
    expect(e.particles).toHaveLength(0);
  });

  it('thins the flame under reduced motion', () => {
    const calm = new Exhaust();
    calm.reducedMotion = true;
    const full = new Exhaust();
    calm.update(source(1), 1 / 60);
    full.update(source(1), 1 / 60);
    expect(calm.particles.length).toBeLessThan(full.particles.length);
  });
});

describe('boss death sequence', () => {
  it('tumbles a wreck, chains blasts, then fires one flash at the end', () => {
    const fx = new Effects();
    fx.bossDeath('skullReaper', { x: 640, y: 300 }, 120);
    expect(fx.wrecks).toHaveLength(1);
    let flashes = 0;
    let last = 0;
    for (let t = 0; t < WRECK_TIME + 1; t += 1 / 60) {
      fx.update(1 / 60);
      if (fx.flash > last + 0.5) flashes += 1;
      last = fx.flash;
    }
    expect(flashes).toBe(1);
    expect(fx.wrecks).toHaveLength(0);
  });

  it('rings out a Blue Star pickup', () => {
    const fx = new Effects();
    fx.starPowerBurst({ x: 10, y: 10 });
    expect(fx.rings.length).toBe(2);
  });
});

describe('boss-defeat flash', () => {
  it('keeps the full flash by default and softens it only for players who opt in to reduced motion', () => {
    expect(flashAlpha(1, false)).toBe(0.55);
    expect(flashAlpha(1, true)).toBeLessThan(0.2);
    expect(flashAlpha(0, false)).toBe(0);
  });
});


describe('shared player weapon effects', () => {
  it('draws Modern/Futuristic player shots as a two-pass tracer with a light core', () => {
    const widths: number[] = [];
    const points: number[][] = [];
    const ctx = {
      save: () => undefined,
      restore: () => undefined,
      beginPath: () => undefined,
      moveTo: (x: number, y: number) => points.push([x, y]),
      lineTo: (x: number, y: number) => points.push([x, y]),
      stroke: () => undefined,
      set lineWidth(value: number) { widths.push(value); },
    } as unknown as CanvasRenderingContext2D;
    drawPlayerShot(ctx, { pos: { x: 20, y: 30 }, vel: { x: 3, y: 4 } }, null, 'modern', 44);
    expect(widths).toEqual([5, 2]);
    expect(Number(points[0]?.[0])).toBeCloseTo(11.6);
    expect(Number(points[0]?.[1])).toBeCloseTo(18.8);
    expect(points[1]).toEqual([20, 30]);
  });

  it('keeps Retro player shots pixel-aligned and uses the weapon default tint', () => {
    const rects: number[][] = [];
    const ctx = {
      save: () => undefined,
      restore: () => undefined,
      fillStyle: '',
      fillRect: (x: number, y: number, w: number, h: number) => rects.push([x, y, w, h]),
    } as unknown as CanvasRenderingContext2D;
    drawPlayerShot(ctx, { pos: { x: 20, y: 30 }, vel: { x: 3, y: 4 } }, null, 'retro', 44);
    expect(rects).toEqual([[18, 28, 4, 4]]);
  });

  it('uses the same three-pass Modern/Futuristic beam glow and core', () => {
    const widths: number[] = [];
    const strokes: string[] = [];
    const ctx = {
      save: () => undefined,
      restore: () => undefined,
      beginPath: () => undefined,
      moveTo: () => undefined,
      lineTo: () => undefined,
      stroke: () => undefined,
      set lineWidth(value: number) { widths.push(value); },
      set strokeStyle(value: string) { strokes.push(value); },
    } as unknown as CanvasRenderingContext2D;
    drawBeamSegment(ctx, { from: { x: 1, y: 2 }, to: { x: 30, y: 40 }, width: 6 }, null, 'futuristic');
    expect(widths).toEqual([14, 6, 2]);
    expect(strokes).toEqual(['#ff4fd873', '#ff4fd8e6', '#fff0fb']);
  });

  it('keeps Retro beams as a single solid pixel-weighted pass', () => {
    const widths: number[] = [];
    let strokeCount = 0;
    const ctx = {
      save: () => undefined,
      restore: () => undefined,
      beginPath: () => undefined,
      moveTo: () => undefined,
      lineTo: () => undefined,
      stroke: () => { strokeCount += 1; },
      set lineWidth(value: number) { widths.push(value); },
    } as unknown as CanvasRenderingContext2D;
    drawBeamSegment(ctx, { from: { x: 0, y: 0 }, to: { x: 10, y: 10 }, width: 5 }, null, 'retro');
    expect(widths).toEqual([6]);
    expect(strokeCount).toBe(1);
  });
});

describe('shared Ion Pulse presentation', () => {
  it('uses the same style-specific progression and dissipation in the sandbox and game', () => {
    const calls: string[] = [];
    const ctx = {
      save: () => calls.push('save'),
      restore: () => calls.push('restore'),
      beginPath: () => calls.push('beginPath'),
      arc: () => calls.push('arc'),
      stroke: () => calls.push('stroke'),
    } as unknown as CanvasRenderingContext2D;
    ionPulseRing(ctx, { x: 10, y: 20 }, 50, 100, '#7fd4ff', 'modern');
    expect(calls).toEqual(['save', 'beginPath', 'arc', 'stroke', 'beginPath', 'arc', 'stroke', 'restore']);
  });

  it('keeps Retro pixel-weighted and omits the secondary rim', () => {
    const widths: number[] = [];
    const ctx = {
      save: () => undefined,
      restore: () => undefined,
      beginPath: () => undefined,
      arc: () => undefined,
      stroke: () => undefined,
      set lineWidth(value: number) { widths.push(value); },
    } as unknown as CanvasRenderingContext2D;
    ionPulseRing(ctx, { x: 0, y: 0 }, 50, 100, '#7fd4ff', 'retro');
    expect(widths).toEqual([4]);
  });
});
