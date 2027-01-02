/** Lessons of the scripted pilot, in the module and the way the trainer drives them. */
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LESSON_ACTION, LESSON_RESULT, LESSON_ROW, LessonWorlds } from '../../tooling/lesson-worlds.ts';
import { TrainingRun } from '../../tooling/training-run.ts';
import { config } from '../helpers/world.ts';

const SCRIPT = resolve(import.meta.dirname, '../../scripts/training-lessons.ts');
const WIDTH = LESSON_ACTION.length;

const row = (worlds: LessonWorlds, seat: number): Float32Array => worlds.rows.slice(seat * LESSON_ROW.length, (seat + 1) * LESSON_ROW.length);
const advice = (values: Float32Array): Float32Array => values.slice(LESSON_ROW.action, LESSON_ROW.result);
const result = (values: Float32Array): Record<(typeof LESSON_RESULT)[number], number> => {
  const at = (key: (typeof LESSON_RESULT)[number]): number => values[LESSON_ROW.result + LESSON_RESULT.indexOf(key)] ?? Number.NaN;
  return { done: at('done'), won: at('won'), level: at('level'), livesLost: at('livesLost'), bossHull: at('bossHull'), seconds: at('seconds'), seed: at('seed') };
};

/** Every seat does what the pilot says. */
function follow(worlds: LessonWorlds, seats: number): void {
  const actions = new Float32Array(seats * WIDTH);
  for (let i = 0; i < seats; i++) actions.set(advice(row(worlds, i)), i * WIDTH);
  worlds.step(actions);
}

describe('lessons of the scripted pilot', () => {
  it('says how much worse each other move would be, and nothing against the one of the pilot', () => {
    const worlds = new LessonWorlds(config(), 1, [{ level: 15, seed: 5 }]);
    let differs = 0;
    for (let i = 0; i < 3000; i++) {
      const values = row(worlds, 0);
      const regret = values.slice(LESSON_ROW.regret);
      expect(regret).toHaveLength(9);
      expect(Math.min(...regret)).toBe(0);
      if (regret.some((r) => r > 400)) differs += 1;
      // The pilot has 16 directions, the model 8: its rounded move may be a little worse.
      const own = regret[advice(values)[0] ?? -1] ?? Number.NaN;
      if (Math.max(...regret) > 50) expect(own).toBeLessThan(Math.max(...regret));
      follow(worlds, 1);
    }
    expect(differs).toBeGreaterThan(0);
  }, 60_000);

  it('shows what the training bridge shows, with the action of the pilot behind it', () => {
    const values = row(new LessonWorlds(config(), 1, [{ level: 15, seed: 5 }]), 0);
    const seen = new TrainingRun(config(), { seed: 5, level: 15, mode: 'campaign' }).observe();
    expect(values.slice(0, LESSON_ROW.action)).toEqual(Float32Array.from([...seen.ego, ...seen.entities.flat(), ...seen.entity_mask, ...seen.status]));
    const [move, aimX, aimY, ...buttons] = advice(values);
    expect(move).toBeGreaterThanOrEqual(0);
    expect(move).toBeLessThanOrEqual(8);
    expect(Math.hypot(aimX ?? 0, aimY ?? 0)).toBeCloseTo(1);
    expect(buttons.every((b) => b === 0 || b === 1)).toBe(true);
    expect(result(values)).toEqual({ done: 0, won: 0, level: 0, livesLost: 0, bossHull: 0, seconds: 0, seed: 0 });
  });

  it('reports each lesson once, takes the next one and then answers zeros', () => {
    const worlds = new LessonWorlds(config(), 2, [{ level: 7, seed: 11 }, { level: 1, seed: 12 }, { level: 1, seed: 13 }]);
    const reports: ReturnType<typeof result>[] = [];
    for (let i = 0; i < 20_000 && reports.length < 3; i++) {
      follow(worlds, 2);
      reports.push(...[0, 1].map((seat) => result(row(worlds, seat))).filter((r) => r.done === 1));
    }
    expect(reports.map((r) => r.seed).sort()).toEqual([11, 12, 13]);
    const boss = reports.find((r) => r.seed === 11);
    expect(boss).toMatchObject({ level: 7, won: 1, bossHull: 0 });
    expect(boss?.seconds).toBeGreaterThan(5);
    follow(worlds, 2);
    expect(worlds.rows.every((value) => value === 0)).toBe(true);
  }, 60_000);

  it('counts the lives and the hull of the boss in a lost lesson', () => {
    const worlds = new LessonWorlds(config(), 1, [{ level: 15, seed: 5 }]);
    let end = result(row(worlds, 0));
    for (let i = 0; i < 10_800 && end.done === 0; i++) {
      worlds.step(new Float32Array(WIDTH));
      end = result(row(worlds, 0));
    }
    expect(end).toMatchObject({ done: 1, won: 0, level: 15, seed: 5 });
    expect(end.livesLost).toBeGreaterThan(0);
    expect(end.bossHull).toBeGreaterThan(0);
  }, 60_000);

  it('answers the trainer with one block for every block of actions', () => {
    const order = { seats: 2, seed: 900, levels: { 15: 3, 7: 1 } };
    const run = spawnSync(process.execPath, [SCRIPT, JSON.stringify(order)], { input: Buffer.alloc(3 * 2 * WIDTH * 4) });
    expect(run.stderr.toString()).toBe('');
    expect(run.status).toBe(0);
    expect(run.stdout.length).toBe(4 * 2 * LESSON_ROW.length * 4);
  }, 20_000);

  it('refuses a level outside the campaign', () => {
    const run = spawnSync(process.execPath, [SCRIPT, JSON.stringify({ seats: 1, lessons: [{ level: 76, seed: 1 }] })], { input: '' });
    expect(run.status).not.toBe(0);
  }, 20_000);
});
