/**
 * The headless training simulator, driven the way the trainer drives it: one
 * JSON command per line in, one JSON answer per line out.
 */
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

const BRIDGE = resolve(import.meta.dirname, '../../scripts/headless_bridge.mjs');
const ROLES = ['campaign', 'autopilot', 'shepherd', 'ant', 'hunter', 'assassin', 'admiral'] as const;
const EGO = { hp: 6, shield: 7, dashCd: 9, invuln: 10 } as const;
const MERCY_RADIUS = 0.35;
/** An idle ship is destroyed well before this step (step 335 at the latest for seeds 1 to 8). */
const IDLE_STEPS = 400;

const observationSchema = z.object({
  ego: z.array(z.number()).length(16),
  entities: z.array(z.array(z.number()).length(8)).length(32),
  entity_mask: z.array(z.number()).length(32),
});
const stepSchema = observationSchema.extend({
  reward: z.number(),
  terminated: z.boolean(),
  truncated: z.boolean(),
  info: z.object({ score: z.number(), wave: z.number(), kills: z.number(), stars: z.number(), step: z.number() }),
});
type Observation = z.infer<typeof observationSchema>;
type Step = z.infer<typeof stepSchema>;

interface Action {
  move_dir?: number;
  aim_x?: number;
  aim_y?: number;
  fire?: number;
  dash?: number;
}

function answers(lines: readonly string[]): unknown[] {
  const run = spawnSync(process.execPath, [BRIDGE], {
    input: `${lines.join('\n')}\n`,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  });
  expect(run.stderr).toBe('');
  expect(run.status).toBe(0);
  return run.stdout.trimEnd().split('\n').map((line): unknown => JSON.parse(line));
}

interface Episode {
  start: Observation;
  steps: Step[];
}

/** Plays one episode per seed in one process; each ends at its first terminated step. */
function episodes(role: string, seeds: readonly number[], actions: readonly Action[]): Episode[] {
  const rows = answers(
    seeds.flatMap((seed) => [
      JSON.stringify({ cmd: 'reset', seed, role }),
      ...actions.map((action) => JSON.stringify({ cmd: 'step', action })),
    ]),
  );
  const size = actions.length + 1;
  return seeds.map((_, i) => {
    const [first, ...rest] = rows.slice(i * size, (i + 1) * size);
    const steps = rest.map((row) => stepSchema.parse(row));
    const end = steps.findIndex((step) => step.terminated);
    return { start: observationSchema.parse(first), steps: end < 0 ? steps : steps.slice(0, end + 1) };
  });
}

function episode(role: string, seed: number, actions: readonly Action[]): Episode {
  const [only] = episodes(role, [seed], actions);
  if (only === undefined) throw new Error('no episode');
  return only;
}

const repeat = (count: number, action: Action): Action[] => Array.from({ length: count }, () => action);
const ego = (obs: Observation, key: keyof typeof EGO): number => obs.ego[EGO[key]] ?? Number.NaN;

/** Distances of the enemy shots: rows marked [_, _, _, _, 0, 1, ttl, 0]. */
const shotDistances = (obs: Observation): number[] =>
  obs.entities
    .filter((row, i) => obs.entity_mask[i] === 1 && row[4] === 0 && row[5] === 1)
    .map((row) => Math.hypot(row[0] ?? 0, row[1] ?? 0));

/** Steps on which the player lost health, with the state just before. */
const hits = (start: Observation, steps: readonly Step[]): { before: Observation; after: Step }[] =>
  steps.flatMap((after, i) => {
    const before = steps[i - 1] ?? start;
    return ego(after, 'hp') < ego(before, 'hp') ? [{ before, after }] : [];
  });

describe('headless training bridge', () => {
  it('answers every role with the observation shape the model expects', () => {
    for (const role of ROLES) {
      const { start, steps } = episode(role, 7, repeat(3, { fire: 1 }));
      expect(ego(start, 'hp')).toBe(1);
      expect(steps).toHaveLength(3);
      expect(steps.at(-1)?.info.step).toBe(3);
    }
  });

  it('replays the same seed and actions to the same result', () => {
    const actions = Array.from({ length: 200 }, (_, i): Action => ({ move_dir: i % 9, aim_x: 1, fire: i % 2, dash: i % 50 === 0 ? 1 : 0 }));
    expect(episode('campaign', 11, actions)).toEqual(episode('campaign', 11, actions));
    expect(episode('campaign', 12, actions)).not.toEqual(episode('campaign', 11, actions));
  });

  it('reports a bad line or command and keeps answering', () => {
    const [badJson, badCommand, reset] = answers(['{', '{"cmd":"fly"}', '', '{"cmd":"reset"}']);
    expect(badJson).toHaveProperty('error');
    expect(badCommand).toEqual({ error: 'Unknown cmd: fly' });
    expect(observationSchema.safeParse(reset).success).toBe(true);
  });

  it('plays an unknown role as the campaign', () => {
    expect(episode('pirate', 5, repeat(200, {}))).toEqual(episode('campaign', 5, repeat(200, {})));
  });

  it('takes one of three lives per campaign hit and ends on the third', () => {
    const { start, steps } = episode('campaign', 3, repeat(IDLE_STEPS, {}));
    const lost = hits(start, steps);
    expect(lost.map(({ after }) => ego(after, 'hp'))).toEqual([2 / 3, 1 / 3, 0]);
    expect(steps.at(-1)?.terminated).toBe(true);
    for (const { after } of lost) expect(ego(after, 'invuln')).toBe(2);
  });

  it('clears the enemy shots near the ship when a shot costs a life', () => {
    let shotHits = 0;
    const seeds = Array.from({ length: 8 }, (_, i) => i + 1);
    for (const { start, steps } of episodes('campaign', seeds, repeat(120, {}))) {
      for (const { before, after } of hits(start, steps)) {
        // A shot reaches at most 0.04 + one step of travel before it hits.
        if (!shotDistances(before).some((d) => d < 0.06)) continue;
        shotHits += 1;
        expect(shotDistances(after).filter((d) => d <= MERCY_RADIUS)).toEqual([]);
      }
    }
    expect(shotHits).toBe(seeds.length);
  });

  it('blocks every campaign hit while the dash shield is up', () => {
    const idle = episode('campaign', 3, repeat(IDLE_STEPS, {}));
    const firstHit = idle.steps.findIndex((step) => ego(step, 'hp') < 1);
    const raise = Math.max(0, firstHit - 5);
    const { steps } = episode('campaign', 3, [...repeat(raise, {}), { dash: 1 }, ...repeat(180, {})]);
    expect(firstHit).toBeGreaterThan(0);
    expect(ego(steps[raise] ?? idle.start, 'dashCd')).toBe(1.2);
    expect(steps.every((step) => ego(step, 'hp') === 1)).toBe(true);
  });

  it('drains the health pool instead of lives outside the campaign', () => {
    const { start, steps } = episode('hunter', 3, repeat(IDLE_STEPS, {}));
    const drops = hits(start, steps).map(({ before, after }) => ego(before, 'hp') - ego(after, 'hp'));
    expect(drops.length).toBeGreaterThan(3);
    for (const drop of drops) expect([0.2, 0.25].some((damage) => Math.abs(drop - damage) < 1e-9)).toBe(true);
    expect(steps.at(-1)?.terminated).toBe(true);
  });

  it('truncates an episode at 3600 steps', () => {
    const rows = answers([
      '{"cmd":"reset","seed":3,"role":"campaign"}',
      ...repeat(3600, {}).map((action) => JSON.stringify({ cmd: 'step', action })),
    ]).slice(-2).map((row) => stepSchema.parse(row));
    expect(rows[0]?.truncated).toBe(false);
    expect(rows[1]?.truncated).toBe(true);
  });
});
