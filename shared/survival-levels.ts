/**
 * Where the campaign ends and which levels of Survival have bosses. The game
 * plans levels with these rules, and the server checks scores with them.
 */
export interface SurvivalLevels {
  /** The first level of Survival. */
  readonly startLevel: number;
  readonly bossFirst: number;
  readonly bossEvery: number;
  readonly bossCounts: readonly { readonly fromLevel: number; readonly max: number }[];
}

export const lastCampaignLevel = (rules: Pick<SurvivalLevels, 'startLevel'>): number => rules.startLevel - 1;

export const isSurvivalBossLevel = (rules: Pick<SurvivalLevels, 'bossFirst' | 'bossEvery'>, level: number): boolean =>
  level >= rules.bossFirst && (level - rules.bossFirst) % rules.bossEvery === 0;

/** The most bosses a boss level of Survival may have. */
export const mostSurvivalBosses = (rules: Pick<SurvivalLevels, 'bossCounts'>, level: number): number =>
  Math.max(1, ...rules.bossCounts.filter((c) => level >= c.fromLevel).map((c) => c.max));
