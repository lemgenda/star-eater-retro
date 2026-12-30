/**
 * The hangar profile (design Section 7): mastery counters, badges, the
 * largest magazine and energy cell, ship upgrades and components, kept between
 * runs on this device and, signed in, in the account. Versioned and
 * zod-validated; older versions are migrated step by step on load.
 */
import * as z from 'zod';
import { logger } from '../core/logger.ts';
import { STORAGE_KEYS } from '../persistence/storage-keys.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import { shipUpgradesOf } from '../combat/health-pool.ts';
import { COMPONENT_IDS, type ComponentId } from '../config/endless-schema.ts';
import { nonNegative } from '../config/schema-primitives.ts';
import { noComponents } from '../endless/components.ts';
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
  /** Ship components and the Alien Laser: absent before v0.120.0, when they belonged to a run. */
  components: z.object(Object.fromEntries(COMPONENT_IDS.map((id) => [id, z.int().min(0).default(0)])) as Record<ComponentId, z.ZodDefault<z.ZodInt>>).default(noComponents),
  alienLaser: z.boolean().default(false),
  /** Since version 2: Shield Upgrades and Hull Plates; 0 means the base value. */
  ship: z.object({ shieldMax: nonNegative, shieldRegen: nonNegative, hullMax: nonNegative }),
});

/** The part of the profile a run takes with it (`HangarSnapshot`). */
export const hangarSnapshotSchema = hangarProfileSchema.omit({ version: true }).extend({ badges: hangarProfileSchema.shape.badges.readonly() });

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
  components: noComponents(),
  alienLaser: false,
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
  components: { ...profile.components },
  alienLaser: profile.alienLaser,
});

const mergeShip = (a: ShipUpgrades, b: ShipUpgrades): ShipUpgrades => ({
  shieldMax: Math.max(a.shieldMax, b.shieldMax),
  shieldRegen: Math.max(a.shieldRegen, b.shieldRegen),
  hullMax: Math.max(a.hullMax, b.hullMax),
});

/** Merge only a run's badges into the stored profile, keeping every other stored value as it is. */
export function recordBadges(storage: StoragePort, world: World): HangarProfile {
  const stored = loadProfile(storage);
  const next: HangarProfile = { ...stored, badges: [...new Set([...stored.badges, ...world.run.mastery.badges])] };
  storage.write(STORAGE_KEYS.hangar, next);
  return next;
}

/**
 * Add only the real mastery uses earned during a lent-ship run (Santa Adventure)
 * since `saved` was last flushed, plus any earned badges. Lent components,
 * capacities, ship upgrades and the Alien Laser are never copied to the hangar.
 */
export function recordMasteryDelta(storage: StoragePort, world: World, saved: Record<MasteryCounter, number>): HangarProfile {
  const stored = loadProfile(storage);
  const nextCounters = { ...stored.counters };
  for (const c of MASTERY_COUNTERS) {
    const whole = Math.floor(world.run.mastery.counters[c]);
    const delta = Math.max(0, whole - saved[c]);
    if (delta > 0) {
      nextCounters[c] += delta;
      saved[c] += delta;
    }
  }
  const next: HangarProfile = {
    ...stored,
    counters: nextCounters,
    badges: [...new Set([...stored.badges, ...world.run.mastery.badges])],
  };
  storage.write(STORAGE_KEYS.hangar, next);
  return next;
}

/** Keep one badge that a run earned outside the mastery tracks. */
export function recordBadge(storage: StoragePort, badge: string): void {
  const stored = loadProfile(storage);
  if (!stored.badges.includes(badge)) storage.write(STORAGE_KEYS.hangar, { ...stored, badges: [...stored.badges, badge] });
}

/** Merge upgrades into the stored profile; nothing kept ever goes down. */
export function mergeIntoProfile(storage: StoragePort, gained: HangarSnapshot): HangarProfile {
  const stored = loadProfile(storage);
  const next: HangarProfile = {
    version: PROFILE_VERSION,
    counters: Object.fromEntries(
      // Stored counters are whole uses; the beam counts energy in fractions within a run.
      MASTERY_COUNTERS.map((c) => [c, Math.max(stored.counters[c], Math.floor(gained.counters[c]))]),
    ) as Record<MasteryCounter, number>,
    badges: [...new Set([...stored.badges, ...gained.badges])],
    magazineCapacity: Math.max(stored.magazineCapacity, gained.magazineCapacity),
    energyCapacity: Math.max(stored.energyCapacity, gained.energyCapacity),
    ship: mergeShip(stored.ship, gained.ship),
    components: Object.fromEntries(COMPONENT_IDS.map((id) => [id, Math.max(stored.components[id], gained.components[id])])) as Record<ComponentId, number>,
    alienLaser: stored.alienLaser || gained.alienLaser,
  };
  storage.write(STORAGE_KEYS.hangar, next);
  return next;
}

/** Merge what a run has so far into the stored profile. */
export function recordRun(storage: StoragePort, world: World): HangarProfile {
  const { mastery, arsenal, components } = world.run;
  return mergeIntoProfile(storage, {
    counters: mastery.counters,
    badges: [...mastery.badges],
    magazineCapacity: arsenal.capacity,
    energyCapacity: arsenal.energyCapacity,
    ship: world.player.health === null ? NO_UPGRADES : shipUpgradesOf(world.player.health),
    components,
    alienLaser: arsenal.alienLaser,
  });
}
