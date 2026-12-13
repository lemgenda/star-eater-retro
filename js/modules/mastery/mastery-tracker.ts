/**
 * Counts uses toward mastery and awards badges (design Section 6). Counters
 * start from the hangar profile and grow in every mode; the campaign still
 * uses base stats (Section 3.4).
 */
import { type HangarSnapshot, type MasteryState, type World } from '../world/types.ts';
import { MASTERY_COUNTERS, type MasteryCounter } from '../../../shared/progress-contract.ts';
import { milestoneReached } from './mastery-curve.ts';
import { milestonesFor, tracksFor } from './mastery-tracks.ts';

export const EMPTY_HANGAR: HangarSnapshot = {
  counters: Object.fromEntries(MASTERY_COUNTERS.map((c) => [c, 0])) as Record<MasteryCounter, number>,
  badges: [],
  magazineCapacity: 0,
  energyCapacity: 0,
  ship: { shieldMax: 0, shieldRegen: 0, hullMax: 0 },
};

export const newMastery = (hangar: HangarSnapshot): MasteryState => ({
  counters: { ...hangar.counters },
  badges: new Set(hangar.badges),
});

/** Add `amount` uses to `counter`, awarding any badge whose milestone is crossed. */
export function recordUse(world: World, counter: MasteryCounter, amount: number): void {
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
  for (const ms of milestonesFor(world.config, counter)) {
    if (!m.badges.has(ms.badge) && uses >= ms.milestone) award(ms.id, ms.badge);
  }
}
