import { describe, expect, it } from 'vitest';
import type { ShipLayer } from '../../js/modules/render/ship-layers.ts';
import type { PaintFrame } from '../../js/modules/render/presenter.ts';
import {
  beamWeapon,
  engine,
  engineGlow,
  ionCore,
  projectileWeapon,
  retroHull,
  shield,
} from '../../js/modules/render/ship-module-painter.ts';
import { MOUNT_TABLES } from '../../js/modules/render/ship-mounts.ts';

interface DrawRecord {
  readonly method: string;
  readonly args: unknown[];
  readonly values: ReadonlyMap<PropertyKey, unknown>;
}

function recordingContext(records: DrawRecord[]): CanvasRenderingContext2D {
  const values = new Map<PropertyKey, unknown>();
  const stack: Map<PropertyKey, unknown>[] = [];
  const gradient = { addColorStop: () => undefined };
  return new Proxy({}, {
    get(_target, key) {
      if (key === 'createRadialGradient' || key === 'createLinearGradient') return () => gradient;
      if (key === 'save') return () => stack.push(new Map(values));
      if (key === 'restore') return () => {
        const previous = stack.pop();
        if (previous) {
          values.clear();
          for (const [k, v] of previous) values.set(k, v);
        }
      };
      return (...args: unknown[]) => records.push({ method: String(key), args, values: new Map(values) });
    },
    set(_target, key, value) {
      values.set(key, value);
      return true;
    },
  }) as CanvasRenderingContext2D;
}

function layer(id: ShipLayer['id'], variation: number, moduleId = 'noseEmitter'): ShipLayer {
  return {
    id,
    variation,
    visible: true,
    animation: 'idle',
    tint: '#d8b400',
    modules: [{ id: moduleId, variation }],
  };
}

function recordsFor(draw: (ctx: CanvasRenderingContext2D, records: DrawRecord[]) => void): DrawRecord[] {
  const records: DrawRecord[] = [];
  draw(recordingContext(records), records);
  return records;
}

describe('production ship component variation progression', () => {
  it('scales each visible module painter output monotonically from rank 1 through rank 10', () => {
    const ranks = Array.from({ length: 10 }, (_, index) => index + 1);
    const engineGlowRadii = ranks.map((rank) => recordsFor((ctx) => {
      engineGlow(ctx, layer('engineGlow', rank), MOUNT_TABLES.modern, 100);
    }).find((record) => record.method === 'arc')?.args[2] as number);
    const engineWidths = ranks.map((rank) => recordsFor((ctx) => {
      engine(ctx, layer('engine', rank), MOUNT_TABLES.modern, 100);
    }).find((record) => record.method === 'fillRect')?.args[2] as number);
    const beamRadii = ranks.map((rank) => recordsFor((ctx) => {
      beamWeapon(ctx, layer('beamWeapon', rank), MOUNT_TABLES.modern, 100);
    }).find((record) => record.method === 'arc')?.args[2] as number);
    const projectileWidths = ranks.map((rank) => recordsFor((ctx) => {
      projectileWeapon(ctx, layer('projectileWeapon', rank, 'noseBlasters'), MOUNT_TABLES.modern, 100);
    }).find((record) => record.method === 'fillRect')?.args[2] as number);
    const ionCoreRadii = ranks.map((rank) => recordsFor((ctx) => {
      ionCore(ctx, layer('ionCore', rank), 100, 'modern');
    }).find((record) => record.method === 'arc')?.args[2] as number);
    const shieldWidths = ranks.map((rank) => recordsFor((ctx) => {
      const frame: PaintFrame = { ctx, time: 0, reducedMotion: true };
      shield(frame, layer('shield', rank), { x: 0, y: 0 }, 30, 10, 'modern', 1);
    }).find((record) => record.method === 'stroke')?.values.get('lineWidth') as number);

    for (const [component, values] of Object.entries({
      engineGlow: engineGlowRadii,
      engine: engineWidths,
      beamWeapon: beamRadii,
      projectileWeapon: projectileWidths,
      ionCore: ionCoreRadii,
      shield: shieldWidths,
    })) {
      expect(values.every(Number.isFinite), component + ' must emit a measurable production draw value at every rank').toBe(true);
      expect(values).toEqual([...values].sort((a, b) => a - b));
      expect(values[9], component + ' rank 10 must exceed rank 1').toBeGreaterThan(values[0] ?? 0);
    }
  });

  it('maps all ten Retro hull progression ranks to the expected added pixel details', () => {
    const counts: number[] = [];
    for (let rank = 1; rank <= 10; rank += 1) {
      const records: DrawRecord[] = [];
      retroHull(recordingContext(records), 108, '#d8b400', rank);
      counts.push(records.filter((record) => record.method === 'fillRect').length);
    }
    expect(counts.slice(0, 3)).toEqual([8, 8, 8]);
    expect(counts.slice(3, 6)).toEqual([10, 10, 10]);
    expect(counts.slice(6, 8)).toEqual([12, 12]);
    expect(counts.slice(8)).toEqual([12, 13]);
  });
});
