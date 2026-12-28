/**
 * The enemies of a Survival level for a budget of threat
 * (docs/implementation-plan.md, section 5.2). A level draws its enemies as
 * before, then trades single ones for stronger or weaker kinds until their
 * threat meets the budget. Pure and seeded.
 */
import type { GameConfig } from '../config/game-config.ts';
import type { EnemyDef } from '../config/schemas.ts';
import type { Rng } from '../core/rng.ts';
import { clamp } from '../core/math.ts';
import { enemyThreat } from './threat.ts';

/** Trades tried before a level is accepted as it is. */
const MOST_TRADES = 200;

/** The threat a level may hold at Survival level `n` (1 on the first) for a score from 0 to 1. */
export function levelBudget(config: GameConfig, n: number, score: number): number {
  const b = config.difficulty.budget;
  return clamp(b.start + (b.levels * n) / (n + b.levelsForHalf) + b.perScore * score, b.limits[0], b.limits[1]);
}

/** The threat of enemies together: their sum, dearer for each pair of kinds that help each other. */
export function groupThreat(config: GameConfig, group: readonly EnemyDef[]): number {
  const kinds = new Set(group.map((e) => e.attack.kind));
  const surcharge = config.difficulty.budget.pairs
    .filter((p) => p.kinds.every((k) => kinds.has(k)))
    .reduce((sum, p) => sum + p.surcharge, 0);
  return (1 + surcharge) * group.reduce((sum, e) => sum + enemyThreat(config, e).total, 0);
}

/** `drawn` with single enemies traded until their threat is within the tolerance of `budget`. */
export function fitToBudget(config: GameConfig, rng: Rng, drawn: readonly EnemyDef[], budget: number): EnemyDef[] {
  const { tolerance } = config.difficulty.budget;
  const group = [...drawn];
  let gap = budget - groupThreat(config, group);
  for (let i = 0; i < MOST_TRADES && group.length > 0 && Math.abs(gap) > tolerance; i++) {
    const slot = rng.int(0, group.length - 1);
    const trial = [...group];
    trial[slot] = rng.pick(config.enemiesByIndex);
    const trialGap = budget - groupThreat(config, trial);
    if (Math.abs(trialGap) >= Math.abs(gap)) continue;
    group[slot] = trial[slot];
    gap = trialGap;
  }
  return group;
}
