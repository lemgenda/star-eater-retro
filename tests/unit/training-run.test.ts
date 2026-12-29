import { describe, expect, it } from 'vitest';
import { SHOOTER_ROLES, snapshotToAgentAction, type AgentAction } from '../../js/ai-agent-bridge.ts';
import { TrainingRun, type EpisodeOptions, type StepResult } from '../../tooling/training-run.ts';
import { NO_INPUT } from '../../js/modules/world/types.ts';
import { config, newWorld, runUntil } from '../helpers/world.ts';

const IDLE: AgentAction = { move_dir: 0, aim_x: 1, aim_y: 0, fire: 0, dash: 0 };
const SURVIVAL = config().progression.endless.startLevel;
const start = (options: Partial<EpisodeOptions> = {}): TrainingRun => new TrainingRun(config(), { seed: 7, ...options });

/** Changes direction twice a second, shoots and uses every power. */
const busy = (i: number): AgentAction => ({ ...IDLE, move_dir: 1 + ((i * 7) % 240 >> 5), fire: 1, dash: Number(i % 90 === 0), ion: Number(i % 70 === 0), beam: 1 });

function play(run: TrainingRun, steps: number, action: (i: number) => AgentAction = busy): StepResult[] {
  const results: StepResult[] = [];
  for (let i = 0; i < steps; i++) {
    const result = run.step(action(i));
    results.push(result);
    if (result.terminated) break;
  }
  return results;
}

describe('training on the real game', () => {
  it('plays the same episode for the same seed and actions', () => {
    expect(play(start(), 900)).toEqual(play(start(), 900));
    expect(play(start({ seed: 8 }), 300)).not.toEqual(play(start(), 300));
  });

  it('gives every role finite numbers of a fixed shape, in both modes', () => {
    for (const role of SHOOTER_ROLES) {
      for (const [mode, level] of [['campaign', 30], ['endless', SURVIVAL + 14]] as const) {
        for (const r of play(start({ role, mode, level }), 400)) {
          expect([r.ego.length, r.entities.length, r.entity_mask.length, r.status.length]).toEqual([16, 32, 32, 21]);
          expect([r.reward, ...r.ego, ...r.status, ...r.entities.flat()].every(Number.isFinite)).toBe(true);
        }
      }
    }
  });

  it('plays the campaign as campaign and Survival in every other role', () => {
    const mode = (role: string): string => start({ role }).step(IDLE).info.mode;
    expect(['campaign', 'nobody', 'hunter', 'admiral'].map(mode)).toEqual(['campaign', 'campaign', 'endless', 'endless']);
  });

  it('starts at any level of its mode and refuses the others', () => {
    expect(start({ level: 45 }).step(IDLE).info.level).toBe(45);
    expect(start({ mode: 'endless', level: 300 }).step(IDLE).info.level).toBe(300);
    expect(() => start({ mode: 'campaign', level: SURVIVAL })).toThrow(RangeError);
    expect(() => start({ mode: 'endless', level: SURVIVAL - 1 })).toThrow(RangeError);
  });

  it('ends when the last life is lost and stays ended', () => {
    const run = start({ mode: 'campaign', level: 15, maxSteps: 100_000 });
    const end = play(run, 20_000, () => IDLE).at(-1);
    expect(end).toMatchObject({ terminated: true, truncated: false, info: { lives: 0, victory: false } });
    expect(end?.reward).toBeLessThan(-2);
    expect(run.step(IDLE)).toMatchObject({ terminated: true, reward: 0.002 });
  });

  it('is cut off after its number of steps', () => {
    expect(play(start({ maxSteps: 5 }), 6).map((r) => r.truncated)).toEqual([false, false, false, false, true, true]);
  });

  /** Flies at the nearest thing of a kind (column 4 of its row) and shoots. */
  function chase(run: TrainingRun, kind: 1 | -1, steps: number): { result: StepResult; before: StepResult | null }[] {
    const results: { result: StepResult; before: StepResult | null }[] = [];
    let before: StepResult | null = null;
    let seen = run.observe();
    for (let i = 0; i < steps; i++) {
      const [dx = 0, dy = 0] = seen.entities.find((row) => row[4] === kind) ?? [];
      const { move_dir } = snapshotToAgentAction({ ...NO_INPUT, moveX: dx, moveY: dy }, 0);
      const result = run.step({ ...IDLE, move_dir, fire: 1 });
      results.push({ result, before });
      if (result.terminated) break;
      before = result;
      seen = result;
    }
    return results;
  }

  it('pays a hunter for a kill and takes it from an admiral', () => {
    const rewardOfKill = (role: string): number => {
      const kill = chase(start({ role, mode: 'endless' }), 1, 3600).find(({ result, before }) => result.info.kills > (before?.info.kills ?? 0));
      if (kill === undefined) throw new Error('no kill');
      return kill.result.reward;
    };
    // The same seed and actions: only the values of the role differ.
    expect(rewardOfKill('hunter') - rewardOfKill('admiral')).toBeGreaterThan(1.6);
  });

  it('charges for damage in Survival by the share of hull and shield it took', () => {
    const pool = newWorld({ mode: 'endless' }).player.health;
    if (pool === null) throw new Error('no health pool');
    const full = pool.hullMax + pool.shieldMax;
    const left = (r: StepResult): number => ((r.ego[6] ?? 0) * pool.hullMax + (r.ego[7] ?? 0) * pool.shieldMax) / full;
    const flight = chase(start({ role: 'autopilot', mode: 'endless' }), 1, 3600);
    const hit = flight.find(({ result, before }) => before !== null && left(before) - left(result) > 0.02);
    if (hit?.before === undefined || hit.before === null) throw new Error('no damage');
    // Everything gone costs as much as three lives of the campaign.
    expect(hit.result.reward).toBeCloseTo(-1.5 * 1.5 * 3 * (left(hit.before) - left(hit.result)), 0);
    expect(hit.result.reward).toBeLessThan(0);
  });

  it('pays for a collected star', () => {
    const star = chase(start({ role: 'ant', mode: 'campaign' }), -1, 3600).find(({ result, before }) => result.info.stars > (before?.info.stars ?? 0));
    expect(star?.result.reward).toBeGreaterThan(1.4);
  });

  it('pays a boss level like any cleared level, when its last boss falls', () => {
    const world = newWorld({ mode: 'campaign', startLevel: 11, invincible: true });
    runUntil(world, (w) => w.flow.phase === 'bossFight', 10);
    expect(world.bosses).toHaveLength(2);
    const run = new TrainingRun(config(), { seed: 7 }, world);
    const [first, last] = [...world.bosses].map((boss) => {
      const { bosses } = run.step(IDLE).info;
      boss.hp = 0;
      // The world stands still for a moment when a boss falls.
      return play(run, 120, () => IDLE).find((r) => r.info.bosses > bosses)?.reward;
    });
    // Both pay 1 for the boss; only the last one clears the level.
    expect(first).toBeCloseTo(1, 0);
    expect((last ?? 0) - (first ?? 0)).toBeCloseTo(3, 0);
  });
});
