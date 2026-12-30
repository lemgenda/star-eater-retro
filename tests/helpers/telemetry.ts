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
import { usesForRank } from '../../js/modules/mastery/mastery-curve.ts';
import { masteryTracks, milestonesFor } from '../../js/modules/mastery/mastery-tracks.ts';
import type { World } from '../../js/modules/world/types.ts';
import { createEnemy } from '../../js/modules/enemies/enemy-factory.ts';
import { botInput } from '../../tooling/bot-pilot.ts';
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
  /** Weapon start events, distinct from trigger holds and energy draw. */
  readonly weaponFires: Readonly<{ starBlaster: number; noseBeam: number }>;
  /** True when the measurement fixture starts with the Alien Laser and its base energy cell. */
  readonly beamReadyAtStart: boolean;
  /** True when a half-depleted shield is measured through a normal cooldown window. */
  readonly shieldRecoveryProbeAtStart: boolean;
}

function tally(pickups: Partial<Record<CollectableKind, PickupTally>>, kind: CollectableKind): PickupTally {
  const entry = (pickups[kind] ??= { spawned: 0, collected: 0, expired: 0, refused: 0 });
  return entry;
}

/** Play `minutes` of Endless Mode with the bot and report what happened. */
export function measureEndless(seed: number, minutes: number, options: { beamReady?: boolean; shieldRecoveryProbe?: boolean } = {}): TelemetryReport {
  const cfg = config();
  const world = newWorld({ seed, mode: 'endless', invincible: true });
  const pickups: Partial<Record<CollectableKind, PickupTally>> = {};
  const weaponFires = { starBlaster: 0, noseBeam: 0 };
  if (options.shieldRecoveryProbe === true) {
    const pool = world.player.health;
    if (pool === null) throw new Error('Endless telemetry fixture requires a shield pool');
    pool.shield = pool.shieldMax / 2;
    world.powers.shield.status = 'cooldown';
    world.powers.shield.remaining = cfg.rules.powerups.shield.base.cooldown;
  }
  if (options.beamReady === true) {
    const arsenal = world.run.arsenal;
    arsenal.alienLaser = true;
    arsenal.energyCapacity = cfg.arsenal.noseBeam.energy.unlockCapacity;
    arsenal.energy = arsenal.energyCapacity;
    const def = cfg.enemiesByIndex[0];
    if (def === undefined) throw new Error('Telemetry fixture requires at least one enemy definition');
    const p = world.player;
    const target = createEnemy(world, def, { x: p.pos.x + Math.cos(p.facing) * 180, y: p.pos.y + Math.sin(p.facing) * 180 }, world.run.plan.scaling, false);
    target.spawning = 0;
    world.enemies.push(target);
  }
  world.events.on('weapon:fired', (e) => {
    if (e.weapon === 'starBlaster') weaponFires.starBlaster += 1;
    if (e.weapon === 'noseBeam') weaponFires.noseBeam += 1;
  });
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
      milestonesFor(cfg, c).map((m) => estimate(m.key, c, usesForRank(m.track, m.milestone.rank, cfg.arsenal.masteryRanks, cfg.arsenal.masteryRankExponent))),
    ),
  ];
  return { seed, minutes, pickups, perMinute, goals, components: { ...world.run.components }, weaponFires, beamReadyAtStart: options.beamReady === true, shieldRecoveryProbeAtStart: options.shieldRecoveryProbe === true };
}
