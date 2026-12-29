/**
 * Where the campaign ends and which levels of Survival have bosses. The game
 * plans levels with these rules, and the server checks scores with them.
 */
export interface SurvivalLevels {
  /** The first level of Survival. */
  readonly startLevel: number;
  readonly miniBossFirst: number;
  readonly miniBossEvery: number;
  readonly bossCounts: readonly { readonly fromLevel: number; readonly max: number }[];
}

export const lastCampaignLevel = (rules: Pick<SurvivalLevels, 'startLevel'>): number => rules.startLevel - 1;

export const isSurvivalBossLevel = (rules: Pick<SurvivalLevels, 'miniBossFirst' | 'miniBossEvery'>, level: number): boolean =>
  level >= rules.miniBossFirst && (level - rules.miniBossFirst) % rules.miniBossEvery === 0;

/** The most bosses a boss level of Survival may have. */
export const mostSurvivalBosses = (rules: Pick<SurvivalLevels, 'bossCounts'>, level: number): number =>
  Math.max(1, ...rules.bossCounts.filter((c) => level >= c.fromLevel).map((c) => c.max));
