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
  const ctx = new Proxy({}, {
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
  return ctx;
}

function layer(id: ShipLayer['id'], variation: number, tint: string | null = '#d8b400'): ShipLayer {
  return { id, variation, visible: true, animation: 'idle', tint, modules: [{ id: 'noseEmitter', variation }] };
}

function callsFor(variation: number) {
  const records: DrawRecord[] = [];
  const ctx = recordingContext(records);
  const size = 100;
  const mounts = MOUNT_TABLES.modern;
  engineGlow(ctx, layer('engineGlow', variation), mounts, size);
  engine(ctx, layer('engine', variation), mounts, size);
  beamWeapon(ctx, layer('beamWeapon', variation), mounts, size);
  projectileWeapon(ctx, layer('projectileWeapon', variation), mounts, size);
  ionCore(ctx, layer('ionCore', variation), size, 'modern');
  const frame: PaintFrame = { ctx, time: 0, reducedMotion: true };
  shield(frame, layer('shield', variation), { x: 0, y: 0 }, 30, 10, 'modern', 1);
  return records;
}

describe('production ship component variation progression', () => {
  it('changes each visible module painter output monotonically from rank 1 through rank 10', () => {
    const byRank = Array.from({ length: 10 }, (_, index) => callsFor(index + 1));
    const first = byRank[0] ?? [];
    const last = byRank[9] ?? [];
    const methodValues = (records: DrawRecord[], method: string, key: PropertyKey) =>
      records.filter((record) => record.method === method).map((record) => Number(record.values.get(key)));
    const arcRadii = (records: DrawRecord[]) =>
      records.filter((record) => record.method === 'arc').map((record) => Number(record.args[2]));

    // Engine glow, engine block, nose emitter, projectile barrel and Ion Core
    // all scale with their own component variation.
    expect(arcRadii(last)[0]).toBeGreaterThan(arcRadii(first)[0] ?? 0);
    const fillWidths = (records: DrawRecord[]) =>
      records.filter((record) => record.method === 'fillRect').map((record) => Number(record.args[2]));
    expect(fillWidths(last).some((width, index) => width > (fillWidths(first)[index] ?? 0))).toBe(true);
    expect(methodValues(last, 'stroke', 'lineWidth').at(-1)).toBeGreaterThan(
      methodValues(first, 'stroke', 'lineWidth').at(-1) ?? 0,
    );

    // Every intermediate rank must remain ordered for the principal size
    // outputs, not merely differ at the endpoints.
    const engineWidths = byRank.map((records) => Number(records.find((record) =>
      record.method === 'fillRect')?.args[2] ?? 0));
    expect(engineWidths).toEqual([...engineWidths].sort((a, b) => a - b));
    expect(engineWidths[9]).toBeGreaterThan(engineWidths[0] ?? 0);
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
    expect(counts.slice(8)).toEqual([13, 13]);
  });
});
