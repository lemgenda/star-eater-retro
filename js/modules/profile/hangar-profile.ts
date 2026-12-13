/**
 * The hangar profile (design Section 7): mastery counters, badges, the
 * largest magazine and energy cell, and ship upgrades, kept between runs on
 * this device. Versioned and
 * zod-validated; older versions are migrated step by step on load.
 */
import * as z from 'zod';
import { logger } from '../core/logger.ts';
import { STORAGE_KEYS } from '../persistence/storage-keys.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import { shipUpgradesOf } from '../combat/health-pool.ts';
import { nonNegative } from '../config/schema-primitives.ts';
import { type HangarSnapshot, type ShipUpgrades, type World } from '../world/types.ts';
import { MASTERY_COUNTERS, type MasteryCounter } from '../../../shared/progress-contract.ts';

export const PROFILE_VERSION = 3;

/** A counter added later loads as 0, so new counters need no migration. */
const counters = z.object(
  Object.fromEntries(MASTERY_COUNTERS.map((c) => [c, z.number().int().min(0).default(0)])) as Record<
    MasteryCounter,
    z.ZodDefault<z.ZodInt>
  >,
);

const hangarProfileSchema = z.object({
  version: z.literal(PROFILE_VERSION),
  counters,
  badges: z.array(z.string().max(32)).max(64),
  magazineCapacity: z.int().min(0),
  /** Since version 3: the largest energy cell; 0 until the Cosmic Horror grants one. */
  energyCapacity: z.int().min(0),
  /** Since version 2: Shield Upgrades and Hull Plates; 0 means the base value. */
  ship: z.object({ shieldMax: nonNegative, shieldRegen: nonNegative, hullMax: nonNegative }),
});

export type HangarProfile = z.infer<typeof hangarProfileSchema>;

type Migration = (data: Record<string, unknown>) => Record<string, unknown>;

const NO_UPGRADES = { shieldMax: 0, shieldRegen: 0, hullMax: 0 };

/** `MIGRATIONS[n]` turns a version n profile into version n + 1. */
const MIGRATIONS: Readonly<Record<number, Migration>> = {
  1: (data) => ({ ...data, ship: { ...NO_UPGRADES } }),
  2: (data) => ({ ...data, energyCapacity: 0 }),
};

const versioned = z.looseObject({ version: z.int().min(1) });

export const defaultProfile = (): HangarProfile => ({
  version: PROFILE_VERSION,
  counters: Object.fromEntries(MASTERY_COUNTERS.map((c) => [c, 0])) as Record<MasteryCounter, number>,
  badges: [],
  magazineCapacity: 0,
  energyCapacity: 0,
  ship: { ...NO_UPGRADES },
});

function migrate(data: Record<string, unknown> & { version: number }): unknown {
  let current: Record<string, unknown> = data;
  for (let v = data.version; v < PROFILE_VERSION; v++) {
    const step = MIGRATIONS[v];
    if (step === undefined) {
      logger.warning('profile.noMigration', { from: v });
      return null;
    }
    current = { ...step(current), version: v + 1 };
  }
  return current;
}

export function loadProfile(storage: StoragePort): HangarProfile {
  const raw = storage.read(STORAGE_KEYS.hangar, versioned);
  if (raw === null) return defaultProfile();
  if (raw.version > PROFILE_VERSION) {
    logger.warning('profile.newerVersion', { version: raw.version });
    return defaultProfile();
  }
  const parsed = hangarProfileSchema.safeParse(migrate(raw));
  if (!parsed.success) {
    logger.warning('profile.invalid', { version: raw.version });
    return defaultProfile();
  }
  return parsed.data;
}

export const toSnapshot = (profile: HangarProfile): HangarSnapshot => ({
  counters: { ...profile.counters },
  badges: [...profile.badges],
  magazineCapacity: profile.magazineCapacity,
  energyCapacity: profile.energyCapacity,
  ship: { ...profile.ship },
});

const mergeShip = (a: ShipUpgrades, b: ShipUpgrades): ShipUpgrades => ({
  shieldMax: Math.max(a.shieldMax, b.shieldMax),
  shieldRegen: Math.max(a.shieldRegen, b.shieldRegen),
  hullMax: Math.max(a.hullMax, b.hullMax),
});

/** Stored counters are whole uses; the beam counts energy in fractions within a run. */
const mergeCounters = (
  stored: Readonly<Record<MasteryCounter, number>>,
  live: Readonly<Record<MasteryCounter, number>>,
): Record<MasteryCounter, number> =>
  Object.fromEntries(MASTERY_COUNTERS.map((c) => [c, Math.max(stored[c], Math.floor(live[c]))])) as Record<MasteryCounter, number>;

/**
 * Merge a run into the stored profile; nothing kept ever goes down. An
 * Endless run keeps its own upgrades, capacities and mastery (spec 20.2):
 * it adds only its badges, and its counters when the data keeps mastery
 * across runs.
 */
export function recordRun(storage: StoragePort, world: World): HangarProfile {
  const stored = loadProfile(storage);
  const live = world.run.mastery;
  if (world.run.mode === 'endless') {
    const keepMastery = !world.config.endless.run.resetMastery;
    const next: HangarProfile = {
      ...stored,
      counters: keepMastery ? mergeCounters(stored.counters, live.counters) : stored.counters,
      badges: [...new Set([...stored.badges, ...live.badges])],
    };
    storage.write(STORAGE_KEYS.hangar, next);
    return next;
  }
  const next: HangarProfile = {
    version: PROFILE_VERSION,
    counters: mergeCounters(stored.counters, live.counters),
    badges: [...new Set([...stored.badges, ...live.badges])],
    magazineCapacity: Math.max(stored.magazineCapacity, world.run.arsenal.capacity),
    energyCapacity: Math.max(stored.energyCapacity, world.run.arsenal.energyCapacity),
    ship: mergeShip(stored.ship, world.player.health === null ? NO_UPGRADES : shipUpgradesOf(world.player.health)),
  };
  storage.write(STORAGE_KEYS.hangar, next);
  return next;
}
