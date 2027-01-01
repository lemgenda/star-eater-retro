/**
 * The hull of a boss in Survival (spec 13.1 and 13.4). Each boss has one of
 * its own there, because the ship has weapons that the campaign does not give.
 * It grows with the level by the curve of the other enemies, and hull and pace
 * follow the score of the player. In LemNet it stays the same, so a boss is worth its price in
 * every round.
 */
import type { BossDef } from '../config/schemas.ts';
import { followsPlayer } from '../endless/follows-player.ts';
import { pilotScore } from '../endless/pilot-score.ts';
import { endlessScaling } from '../progression/level-planner.ts';
import type { World } from '../world/types.ts';

/** A hull in whole Azure Bomb hits of the campaign. */
export const wholeBombs = (def: BossDef, hull: number): number => Math.ceil(hull / def.bombDamage) * def.bombDamage;

export interface SurvivalStrength {
  readonly hull: number;
  readonly cooldownDivisor: number;
}

/** `share` is the part of the big boss's hull that a mini boss has. */
export function survivalStrength(world: World, def: BossDef, share: number): SurvivalStrength {
  const { config, run } = world;
  const e = config.progression.endless;
  const level = run.lemnet === null ? Math.max(run.level, e.bossFirst) : e.bossFirst;
  const first = endlessScaling(config, e.bossFirst);
  const now = endlessScaling(config, level);
  const score = followsPlayer(world) ? pilotScore(world) : null;
  const fitted = ({ start, perScore }: typeof e.bossHullByScore): number => (score === null ? 1 : start + perScore * score);
  return {
    hull: wholeBombs(def, e.bossHull[def.id] * share * (now.hpScale / first.hpScale) * fitted(e.bossHullByScore)),
    cooldownDivisor: e.bossCooldownDivisor * (first.cooldown / now.cooldown) * fitted(e.bossPaceByScore),
  };
}
