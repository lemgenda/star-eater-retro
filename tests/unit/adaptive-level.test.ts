import { describe, expect, it } from 'vitest';
import { Rng } from '../../js/modules/core/rng.ts';
import { adaptPlan } from '../../js/modules/endless/adaptive-level.ts';
import { groupThreat } from '../../js/modules/endless/threat-budget.ts';
import { enemyDef } from '../../js/modules/config/game-config.ts';
import { planLevel } from '../../js/modules/progression/level-planner.ts';
import type { LevelPlan } from '../../js/modules/world/types.ts';
import { config } from '../helpers/world.ts';

const adapted = (level: number, seed: number, score: number): LevelPlan =>
  adaptPlan(config(), planLevel(config(), level, new Rng(seed), { keep: { id: 'killAll', target: null } }), new Rng(seed), score);
const count = (plan: LevelPlan): number => plan.population.reduce((sum, p) => sum + p.count, 0);
const threat = (plan: LevelPlan): number =>
  groupThreat(config(), plan.population.flatMap((p) => Array.from({ length: p.count }, () => enemyDef(config(), p.type))));

describe('levels that follow the player', () => {
  it('sends the first five bosses alone and in their order', () => {
    const sent = [90, 105, 120, 135, 150].map((level) => adapted(level, level, 0.9));
    expect(sent.map((p) => p.bosses)).toEqual(config().bossOrder.map((b) => [b.id]));
    for (const plan of sent) expect(plan.population).toEqual([]);
  });

  it('gives later bosses an escort, and a goal that counts the bosses only', () => {
    const plan = adapted(225, 3, 0.6);
    expect(count(plan)).toBeGreaterThan(0);
    expect(plan.mission).toEqual({ id: 'bosses', goal: plan.bosses.length });
  });

  it.each([76, 96, 131])('keeps the number of ships on level %i and sends stronger ones to a better player', (level) => {
    const today = planLevel(config(), level, new Rng(4), { keep: { id: 'killAll', target: null } });
    const [weak, strong] = [adapted(level, 4, 0.1), adapted(level, 4, 0.8)];
    expect(count(weak)).toBe(count(today));
    expect(count(strong)).toBe(count(today));
    expect(threat(strong)).toBeGreaterThan(threat(weak));
  });

  it('keeps the target of a hunt', () => {
    const plan = planLevel(config(), 96, new Rng(2), { keep: { id: 'hunt', target: 'shooter.blue' } });
    const hunted = (p: LevelPlan): number | undefined => p.population.find((x) => x.type === 'shooter.blue')?.count;
    expect(hunted(adaptPlan(config(), plan, new Rng(1), 0.1))).toBeGreaterThanOrEqual(hunted(plan) ?? 1);
  });
});
