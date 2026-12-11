/**
 * Endless sectors (design Section 5.4): a normal Endless level clears when
 * its wave quota of kills is reached, or after the survival fallback,
 * whichever comes first. Gold Stars are not used.
 */
import type { World } from '../world/types.ts';

/** Kills needed to clear the current sector. */
export function sectorQuota(world: World): number {
  const enemies = world.run.plan.population.reduce((n, p) => n + p.count, 0);
  return Math.max(1, Math.ceil(enemies * world.config.endless.sector.quotaPerEnemy));
}

/** Seconds left before the survival fallback clears the sector. */
export const sectorTimeLeft = (world: World): number =>
  Math.max(0, world.config.endless.sector.survivalFallback - world.run.sectorTime);

export const sectorCleared = (world: World): boolean =>
  world.run.progress >= sectorQuota(world) || sectorTimeLeft(world) <= 0;
