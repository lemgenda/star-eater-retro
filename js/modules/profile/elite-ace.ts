/**
 * The Elite Ace badge: every upgrade at its maximum, which is each ship
 * component at its last level and each mastery track at its goal. The badge
 * keeps the rank should an update raise a maximum.
 */
import { COMPONENT_IDS } from '../config/endless-schema.ts';
import { isMaxed } from '../endless/components.ts';
import { milestoneReached } from '../mastery/mastery-curve.ts';
import { masteryTracks } from '../mastery/mastery-tracks.ts';
import type { World } from '../world/types.ts';

export const fullyUpgraded = (world: World): boolean =>
  COMPONENT_IDS.every((id) => isMaxed(world, id)) &&
  masteryTracks(world.config).every((ref) => milestoneReached(ref.track, world.run.mastery.counters[ref.counter]));
