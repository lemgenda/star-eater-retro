/**
 * The Elite Ace badge: every upgrade of one Endless run at its maximum, which
 * is each ship component at its last level and each mastery track at its goal.
 * Upgrades belong to the run (spec 20.2), so the badge keeps the achievement
 * when a new run starts.
 */
import { COMPONENT_IDS } from '../config/endless-schema.ts';
import { isMaxed } from '../endless/components.ts';
import { milestoneReached } from '../mastery/mastery-curve.ts';
import { masteryTracks } from '../mastery/mastery-tracks.ts';
import type { World } from '../world/types.ts';

export const ELITE_BADGE = 'EliteAce';

export const fullyUpgraded = (world: World): boolean =>
  COMPONENT_IDS.every((id) => isMaxed(world, id)) &&
  masteryTracks(world.config).every((ref) => milestoneReached(ref.track, world.run.mastery.counters[ref.counter]));
