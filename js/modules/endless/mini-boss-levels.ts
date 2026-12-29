/** Mini boss levels of Survival (spec 13.1): when they come, who can come, and what they give. */
import type { GameConfig } from '../config/game-config.ts';
import type { HeadStart } from '../config/mini-boss-schema.ts';
import type { BossAttackId, BossId } from '../config/schemas.ts';
import { campaignEnd, isEndlessBossLevel } from '../progression/level-planner.ts';

export interface MiniBoss {
  readonly boss: BossId;
  readonly skill: BossAttackId;
  readonly threat: number;
}

/** Every fifth level of Survival that has no big bosses. */
export function isSurvivalMiniLevel(config: GameConfig, level: number): boolean {
  const n = level - campaignEnd(config);
  return n > 0 && n % config.miniBosses.survival.every === 0 && !isEndlessBossLevel(config, level);
}

/** Every boss with each of its skills. */
export function survivalMiniBosses(config: GameConfig): MiniBoss[] {
  const { skills, survival } = config.miniBosses;
  return config.bossOrder.flatMap(({ id }) => skills[id].map((skill) => ({ boss: id, skill, threat: survival.threat[id][skill] ?? 0 })));
}

/** The most mini bosses a level may have. */
export const mostMiniBosses = (config: GameConfig, level: number): number =>
  Math.max(1, ...config.miniBosses.survival.counts.filter((c) => level >= c.fromLevel).map((c) => c.max));

/** What the level after a mini boss level starts with; the rewards take turns. */
export function survivalReward(config: GameConfig, level: number): HeadStart {
  const { rewards } = config.miniBosses.survival;
  const first = campaignEnd(config) + 1;
  const before = Array.from({ length: level - first }, (_, i) => first + i).filter((l) => isSurvivalMiniLevel(config, l)).length;
  return rewards[before % rewards.length] ?? [];
}
