/** Points for an enemy: its own, or by its threat where the levels follow the player (plan 5.2, B1). */
import type { GameConfig } from '../config/game-config.ts';
import type { EnemyDef } from '../config/schemas.ts';
import type { World } from '../world/types.ts';
import { followsPlayer } from './follows-player.ts';
import { enemyThreat } from './threat.ts';

export function threatPoints(config: GameConfig, def: EnemyDef): number {
  const { perThreat, roundTo } = config.difficulty.points;
  // No setting pays more than the dearest enemy of the campaign, which the check of scores on the server counts on.
  const most = Math.max(...config.enemiesByIndex.map((e) => e.points));
  return Math.min(most, Math.max(roundTo, Math.round((enemyThreat(config, def).total * perThreat) / roundTo) * roundTo));
}

export const enemyPoints = (world: World, def: EnemyDef): number =>
  followsPlayer(world) ? threatPoints(world.config, def) : def.points;
