/**
 * Counts uses toward mastery and awards badges (design Section 6, spec
 * 20.5). Counters are run state (spec 20.2) and grow from real use only;
 * the campaign still uses base stats (Section 3.4). A track's badge comes
 * at its goal, a milestone's badge at its rank, and an earned badge is
 * never taken away.
 */
import { type HangarSnapshot, type MasteryState, type World } from '../world/types.ts';
import { MASTERY_COUNTERS, type MasteryCounter } from '../../../shared/progress-contract.ts';
import { noComponents } from '../endless/components.ts';
import { withLent } from './lent-mastery.ts';
import { masteryRank, milestoneReached } from './mastery-curve.ts';
import { milestonesFor, tracksFor, type MilestoneRef } from './mastery-tracks.ts';

export const EMPTY_HANGAR: HangarSnapshot = {
  counters: Object.fromEntries(MASTERY_COUNTERS.map((c) => [c, 0])) as Record<MasteryCounter, number>,
  badges: [],
  magazineCapacity: 0,
  energyCapacity: 0,
  ship: { shieldMax: 0, shieldRegen: 0, hullMax: 0 },
  components: noComponents(),
  alienLaser: false,
};

export const newMastery = (hangar: HangarSnapshot): MasteryState => ({
  counters: { ...hangar.counters },
  badges: new Set(hangar.badges),
});

/** Whether `uses` reach a milestone's rank. */
const rankReached = (world: World, ref: MilestoneRef, uses: number): boolean =>
  masteryRank(ref.track, uses, world.config.arsenal.masteryRanks, world.config.arsenal.masteryRankExponent) >= ref.milestone.rank;

/**
 * Whether the run holds a milestone (`<owner>.<id>`, for example
 * `noseBeam.dualLaser`): its rank is reached, or its badge was earned.
 */
export function hasMilestone(world: World, counter: MasteryCounter, id: string): boolean {
  const ref = milestonesFor(world.config, counter).find((m) => m.milestone.id === id);
  if (ref === undefined) return false;
  const badge = ref.milestone.badge;
  return (badge !== undefined && world.run.mastery.badges.has(badge)) || rankReached(world, ref, withLent(world, ref.track, world.run.mastery.counters[counter]));
}

/** Add `amount` uses to `counter`, awarding any badge whose goal or rank is crossed. */
export function recordUse(world: World, counter: MasteryCounter, amount: number): void {
  if (amount <= 0) return;
  const m = world.run.mastery;
  m.counters[counter] += amount;
  const uses = m.counters[counter];
  const award = (id: string, badge: string): void => {
    m.badges.add(badge);
    world.events.enqueue('mastery:badge', { track: id, badge });
  };
  for (const ref of tracksFor(world.config, counter)) {
    const badge = ref.track.badge;
    if (badge !== undefined && !m.badges.has(badge) && milestoneReached(ref.track, uses)) award(ref.id, badge);
  }
  for (const ref of milestonesFor(world.config, counter)) {
    const badge = ref.milestone.badge;
    if (badge !== undefined && !m.badges.has(badge) && rankReached(world, ref, uses)) award(ref.key, badge);
  }
}
