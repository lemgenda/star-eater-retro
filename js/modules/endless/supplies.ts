/**
 * How much a supply gives (spec 20.3): a fixed amount, and in Survival at
 * least a share of what the ship can hold, so that it still counts on a ship
 * that has grown. The campaign and Santa Adventure keep the fixed amounts.
 */
import type { SupplyId } from '../config/endless-schema.ts';
import type { World } from '../world/types.ts';

export function supplyAmount(world: World, supply: SupplyId, fixed: number, most: number): number {
  if (world.run.mode !== 'endless' || world.run.santa !== null) return fixed;
  return Math.max(fixed, Math.round(world.config.endless.supplyShares[supply] * most));
}
