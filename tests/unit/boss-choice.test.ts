import { describe, expect, it } from 'vitest';
import type { BossDef } from '../../js/modules/config/schemas.ts';
import { Rng } from '../../js/modules/core/rng.ts';
import { chooseBosses, escortCount } from '../../js/modules/endless/boss-choice.ts';
import { reinforcementThreat, type Battle } from '../../js/modules/endless/reinforcements.ts';
import { bossThreat } from '../../js/modules/endless/threat.ts';
import { config } from '../helpers/world.ts';

const threat = (group: readonly BossDef[]): number => group.reduce((sum, b) => sum + bossThreat(config(), b).total, 0);
const average = (most: number, score: number): number => {
  let sum = 0;
  for (let seed = 1; seed <= 40; seed++) sum += threat(chooseBosses(config(), new Rng(seed), most, score));
  return sum / 40;
};

describe('bosses for a player', () => {
  it.each([1, 2, 3, 4, 5])('never sends more than %i bosses, nor two of a kind', (most) => {
    for (let seed = 1; seed <= 60; seed++) {
      const rng = new Rng(seed);
      const ids = chooseBosses(config(), rng, most, rng.float()).map((b) => b.id);
      expect(ids.length).toBeGreaterThan(0);
      expect(ids.length).toBeLessThanOrEqual(most);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it.each([1, 3, 5])('sends stronger ones to a better player, with up to %i at once', (most) => {
    expect(average(most, 0.9)).toBeGreaterThan(average(most, 0.5));
    expect(average(most, 0.5)).toBeGreaterThan(average(most, 0.1));
  });

  it('does not send the same group every time', () => {
    const groups = Array.from({ length: 20 }, (_, seed) => chooseBosses(config(), new Rng(seed), 3, 0.5).map((b) => b.id).join());
    expect(new Set(groups).size).toBeGreaterThan(1);
  });

  it('adds escorts from their first level up to the most', () => {
    const e = config().difficulty.bosses.escorts;
    expect(escortCount(config(), e.fromLevel - 1)).toBe(0);
    expect(escortCount(config(), e.fromLevel)).toBe(e.start);
    expect(escortCount(config(), 9999)).toBe(e.most);
  });
});

describe('reinforcements', () => {
  const battle: Battle = { mission: 'killAll', field: 25, budget: 40, left: 8, elapsed: 20, hull: 0.9, sent: 0 };
  const sent = (change: Partial<Battle>): number => reinforcementThreat(config(), new Rng(3), { ...battle, ...change });

  it('come for a fast player with a whole ship', () => {
    const [low, high] = config().difficulty.reinforcements.extra;
    expect(sent({})).toBeGreaterThanOrEqual(battle.field * low);
    expect(sent({})).toBeLessThanOrEqual(battle.field * high);
    expect(sent({ mission: 'waves' })).toBeGreaterThan(0);
  });

  it.each<[string, Partial<Battle>]>([
    ['too much of the threat is left', { left: 20 }],
    ['the second group is not due yet', { sent: 1 }],
    ['the player is slow', { elapsed: 60 }],
    ['the hull is damaged', { hull: 0.5 }],
    ['they already came twice', { sent: 2 }],
    ['the mission is a hunt', { mission: 'hunt' }],
    ['the mission is to survive', { mission: 'survive' }],
    ['bosses are on the field', { mission: 'bosses' }],
  ])('stay away when %s', (_name, change) => {
    expect(sent(change)).toBe(0);
  });
});
