/**
 * The ship of a Santa Adventure run: every part has the skill level of the
 * day, since no upgrade can be picked up. Fitting it fills the ship.
 */
import { fitLentShip } from '../endless/lent-ship.ts';
import type { World } from '../world/types.ts';
import type { SantaEntry, SantaSeason } from './santa-season.ts';

/** Take the values of `season`; a new skill level refits and refills the ship. */
export function applySantaSeason(world: World, season: SantaSeason): void {
  const { run } = world;
  const refit = run.santa?.skill !== season.skill;
  run.santa = { ...season };
  if (!refit) return;
  fitLentShip(world, season.skill);
}

/** Begin or go on with a Santa Adventure run: a whole ship, and the lives and Presents the server keeps. */
export function enterSanta(world: World, entry: SantaEntry): void {
  const { skill, presentRarity, nickTokenRarity } = entry;
  world.run.santa = null;
  applySantaSeason(world, { skill, presentRarity, nickTokenRarity });
  world.player.lives = entry.lives;
  world.run.score = entry.presents;
  world.run.bestScore = entry.presents;
}
