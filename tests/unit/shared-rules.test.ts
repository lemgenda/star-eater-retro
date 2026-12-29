import { describe, expect, it } from 'vitest';
import { SAVE_SLOTS } from '../../shared/progress-contract.ts';
import { rightOfSlot } from '../../shared/save-rights.ts';
import { isSurvivalBossLevel, lastCampaignLevel, mostSurvivalBosses } from '../../shared/survival-levels.ts';
import { inPlay } from '../../js/modules/world/in-play.ts';
import { newWorld } from '../helpers/world.ts';

describe('rules the game and the server share', () => {
  it('asks the right of each save slot', () => {
    expect(Object.fromEntries(SAVE_SLOTS.map((slot) => [slot, rightOfSlot(slot)]))).toMatchObject({
      'auto-campaign': 'campaignAutosave',
      'auto-endless': 'endlessAutosave',
      'manual-1': 'saveTokens',
    });
  });

  it('knows the end of the campaign and the boss levels of Survival', () => {
    const rules = { startLevel: 11, miniBossFirst: 20, miniBossEvery: 5, bossCounts: [{ fromLevel: 20, max: 1 }, { fromLevel: 30, max: 2 }] };
    expect(lastCampaignLevel(rules)).toBe(10);
    expect([15, 20, 21, 25].map((level) => isSurvivalBossLevel(rules, level))).toEqual([false, true, false, true]);
    expect([10, 20, 30].map((level) => mostSurvivalBosses(rules, level))).toEqual([1, 1, 2]);
  });
});

describe('the fight is on', () => {
  it('in a level and in a boss fight only', () => {
    const { flow } = newWorld();
    const on = (['active', 'bossFight', 'intro', 'gameOver'] as const).filter((phase) => inPlay({ flow: { ...flow, phase } }));
    expect(on).toEqual(['active', 'bossFight']);
  });
});
