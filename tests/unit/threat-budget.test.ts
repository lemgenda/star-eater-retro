import { describe, expect, it } from 'vitest';
import { enemyByIndex } from '../../js/modules/config/game-config.ts';
import type { EnemyDef } from '../../js/modules/config/schemas.ts';
import { Rng } from '../../js/modules/core/rng.ts';
import { fitToBudget, groupThreat, levelBudget } from '../../js/modules/endless/threat-budget.ts';
import { config } from '../helpers/world.ts';

const { limits, tolerance } = config().difficulty.budget;
const draw = (rng: Rng, count: number): EnemyDef[] => Array.from({ length: count }, () => rng.pick(config().enemiesByIndex));

describe('budget of a Survival level', () => {
  it('rises with the level and with the score, between its limits', () => {
    expect(levelBudget(config(), 10, 0.5)).toBeGreaterThan(levelBudget(config(), 1, 0.5));
    expect(levelBudget(config(), 10, 0.9)).toBeGreaterThan(levelBudget(config(), 10, 0.2));
    expect(levelBudget(config(), 9999, 1)).toBe(limits[1]);
  });

  it('still tells players apart on the highest levels', () => {
    expect(levelBudget(config(), 9999, 0.8) - levelBudget(config(), 9999, 0.4)).toBeGreaterThan(tolerance * 4);
  });

  it.each([8, 12, 16])('meets the budget with %i enemies and keeps their number', (count) => {
    for (let seed = 1; seed <= 50; seed++) {
      const rng = new Rng(seed);
      const budget = count * 2.6;
      const group = fitToBudget(config(), rng, draw(rng, count), budget);
      expect(group).toHaveLength(count);
      expect(Math.abs(groupThreat(config(), group) - budget)).toBeLessThanOrEqual(tolerance);
    }
  });

  it('gives the same enemies for the same seed', () => {
    const level = (): string[] => {
      const rng = new Rng(7);
      return fitToBudget(config(), rng, draw(rng, 12), 36).map((e) => e.id);
    };
    expect(level()).toEqual(level());
  });

  it('counts kinds that help each other as more than their sum', () => {
    const ram = enemyByIndex(config(), 1);
    const beam = enemyByIndex(config(), 3);
    const apart = groupThreat(config(), [ram]) + groupThreat(config(), [beam]);
    expect(groupThreat(config(), [ram, beam])).toBeGreaterThan(apart);
  });
});
