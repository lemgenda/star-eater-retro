/** Large campaign levels send their enemies in two groups (spec 11.2). */
import { describe, expect, it } from 'vitest';
import { directorSystem } from '../../js/modules/enemies/director.ts';
import type { World } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const { groups } = config().progression;
const { intro, spawnStagger } = config().rules.levelFlow;

const entered = (w: World, seconds: number): number => {
  w.enemies = [];
  directorSystem.update(w, seconds);
  return w.enemies.length;
};

describe('enemy groups of the campaign', () => {
  it('sends half of a large level at the start and the rest later', () => {
    const w = newWorld({ startLevel: 3 });
    expect(w.director.queue).toHaveLength(10);
    expect(entered(w, 10 * spawnStagger)).toBe(5);
    expect(entered(w, intro + groups.after - 11 * spawnStagger)).toBe(0);
    expect(entered(w, 10 * spawnStagger)).toBe(5);
    expect(w.director.queue).toEqual([]);
  });

  it('mixes the types of a level in both groups', () => {
    const w = newWorld({ startLevel: 20 });
    const later = w.director.queue.filter((r) => r.delay >= intro + groups.after);
    expect(later).toHaveLength(3);
    expect(new Set(w.director.queue.map((r) => r.type)).size).toBeGreaterThan(1);
  });

  it.each([
    ['a small level', () => newWorld({ startLevel: 1 })],
    ['Survival', () => newWorld({ mode: 'endless', startLevel: 76 })],
  ])('keeps %s in one group', (_name, world) => {
    const { queue } = world().director;
    expect(queue.length).toBeGreaterThan(0);
    expect(queue.map((r) => r.delay)).toEqual(queue.map((_, i) => i * spawnStagger));
  });
});
