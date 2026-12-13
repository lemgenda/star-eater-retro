/**
 * Bot telemetry for the mastery goals and the Endless spawn totals (spec
 * 20.5, owner decision D-07): the invincible scripted bot plays Endless
 * Mode from level 76, and the run reports what appeared, what was
 * collected and how fast each mastery counter grew. Goals are
 * extrapolated linearly from that rate, so a short run gives a first
 * estimate and a longer one a better one. A test tool, never game code.
 */
import { MASTERY_COUNTERS, type MasteryCounter } from '../../shared/progress-contract.ts';
import type { CollectableKind } from '../../js/modules/config/schemas.ts';
import { masteryTracks, milestonesFor } from '../../js/modules/mastery/mastery-tracks.ts';
import type { World } from '../../js/modules/world/types.ts';
import { botInput } from './bot.ts';
import { config, newWorld, run } from './world.ts';

interface PickupTally {
  spawned: number;
  collected: number;
  expired: number;
  refused: number;
}

interface GoalEstimate {
  /** A track id (`starBlaster.range`) or a milestone id (`noseBeam.DualLaser`). */
  readonly id: string;
  readonly counter: MasteryCounter;
  readonly goal: number;
  /** Minutes of play to reach the goal at the measured rate; Infinity when the counter never moved. */
  readonly minutes: number;
}

export interface TelemetryReport {
  readonly seed: number;
  readonly minutes: number;
  readonly pickups: Readonly<Partial<Record<CollectableKind, PickupTally>>>;
  /** Counter growth per minute of play. */
  readonly perMinute: Readonly<Record<MasteryCounter, number>>;
  readonly goals: readonly GoalEstimate[];
  readonly components: World['run']['components'];
}

function tally(pickups: Partial<Record<CollectableKind, PickupTally>>, kind: CollectableKind): PickupTally {
  const entry = (pickups[kind] ??= { spawned: 0, collected: 0, expired: 0, refused: 0 });
  return entry;
}

/** Play `minutes` of Endless Mode with the bot and report what happened. */
export function measureEndless(seed: number, minutes: number): TelemetryReport {
  const cfg = config();
  const world = newWorld({ seed, mode: 'endless', invincible: true });
  const pickups: Partial<Record<CollectableKind, PickupTally>> = {};
  world.events.on('collectable:spawned', (e) => (tally(pickups, e.kind).spawned += 1));
  world.events.on('collectable:collected', (e) => (tally(pickups, e.kind).collected += 1));
  world.events.on('collectable:expired', (e) => (tally(pickups, e.kind).expired += 1));
  world.events.on('collectable:refused', (e) => (tally(pickups, e.kind).refused += 1));
  const start = { ...world.run.mastery.counters };
  run(world, minutes * 60, botInput);
  world.events.flush();
  const perMinute = Object.fromEntries(
    MASTERY_COUNTERS.map((c) => [c, (world.run.mastery.counters[c] - start[c]) / minutes]),
  ) as Record<MasteryCounter, number>;
  const estimate = (id: string, counter: MasteryCounter, goal: number): GoalEstimate => ({
    id,
    counter,
    goal,
    minutes: perMinute[counter] > 0 ? goal / perMinute[counter] : Infinity,
  });
  const goals = [
    ...masteryTracks(cfg).map((t) => estimate(t.id, t.counter, t.track.milestone)),
    ...MASTERY_COUNTERS.flatMap((c) =>
      milestonesFor(cfg, c).map((m) => estimate(m.key, c, (m.track.milestone * m.milestone.rank) / cfg.arsenal.masteryRanks)),
    ),
  ];
  return { seed, minutes, pickups, perMinute, goals, components: { ...world.run.components } };
}
