/**
 * Mastery-driven ship components (spec 20.3 and 20.4), Endless only: the
 * Shield Integrity Capacitor (shield HP, from seconds with the Shield
 * power-up active), the Shield Regulator (shield HP regained per second,
 * from the shield HP regained) and the Rear Jets (top speed and thrust,
 * from seconds of thrust). Each follows the shared mastery curve of its
 * counter in the run.
 */
import type { MasteryTrack } from '../config/arsenal-schema.ts';
import type { GameConfig } from '../config/game-config.ts';
import { masteryValue } from '../mastery/mastery-curve.ts';
import type { HealthPool, World } from '../world/types.ts';
import type { MasteryCounter } from '../../../shared/progress-contract.ts';

type Counters = Readonly<Record<MasteryCounter, number>>;

const value = (config: GameConfig, track: MasteryTrack, uses: number): number =>
  masteryValue(track, uses, config.arsenal.masteryExponent);

/** The shield a run's counters give: capacity in HP and regeneration in HP per second. */
export interface ShieldSize {
  readonly max: number;
  readonly regen: number;
}

export const shieldSize = (config: GameConfig, counters: Counters): ShieldSize => ({
  max: value(config, config.arsenal.capacitor.stats.shieldCapacity, counters.shieldSeconds),
  regen: value(config, config.arsenal.regulator.stats.shieldRegen, counters.shieldRegained),
});

/** Follow the Capacitor and the Regulator as they grow; the shield never exceeds its capacity. */
export function syncShield(world: World, pool: HealthPool): void {
  const size = shieldSize(world.config, world.run.mastery.counters);
  pool.shieldMax = size.max;
  pool.shieldRegen = size.regen;
  pool.shield = Math.min(pool.shield, size.max);
}

/** Rear Jets: the factor on top speed and thrust; 1 outside Endless (D-11, campaign fairness). */
export const jetFactor = (world: World): number =>
  world.run.mode === 'endless'
    ? value(world.config, world.config.arsenal.rearJets.stats.speedFactor, world.run.mastery.counters.thrustSeconds)
    : 1;
