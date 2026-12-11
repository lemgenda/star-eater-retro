/**
 * The hangar profile (design Section 7): mastery counters, badges and the
 * largest magazine, kept between runs on this device. Versioned and
 * zod-validated; older versions are migrated step by step on load.
 */
import * as z from 'zod';
import { logger } from '../core/logger.ts';
import { STORAGE_KEYS, type StoragePort } from '../persistence/storage-port.ts';
import { MASTERY_COUNTERS, type HangarSnapshot, type MasteryCounter, type World } from '../world/types.ts';

export const PROFILE_VERSION = 1;

/** A counter added later loads as 0, so new counters need no migration. */
const counters = z.object(
  Object.fromEntries(MASTERY_COUNTERS.map((c) => [c, z.number().int().min(0).default(0)])) as Record<
    MasteryCounter,
    z.ZodDefault<z.ZodInt>
  >,
);

export const hangarProfileSchema = z.object({
  version: z.literal(PROFILE_VERSION),
  counters,
  badges: z.array(z.string().max(32)).max(64),
  magazineCapacity: z.int().min(0),
});

export type HangarProfile = z.infer<typeof hangarProfileSchema>;

type Migration = (data: Record<string, unknown>) => Record<string, unknown>;

/** `MIGRATIONS[n]` turns a version n profile into version n + 1. */
const MIGRATIONS: Readonly<Record<number, Migration>> = {};

const versioned = z.looseObject({ version: z.int().min(1) });

export const defaultProfile = (): HangarProfile => ({
  version: PROFILE_VERSION,
  counters: Object.fromEntries(MASTERY_COUNTERS.map((c) => [c, 0])) as Record<MasteryCounter, number>,
  badges: [],
  magazineCapacity: 0,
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
});

/** Merge a run into the stored profile; nothing kept ever goes down. */
export function recordRun(storage: StoragePort, world: World): HangarProfile {
  const stored = loadProfile(storage);
  const live = world.run.mastery;
  const next: HangarProfile = {
    version: PROFILE_VERSION,
    counters: Object.fromEntries(
      MASTERY_COUNTERS.map((c) => [c, Math.max(stored.counters[c], live.counters[c])]),
    ) as Record<MasteryCounter, number>,
    badges: [...new Set([...stored.badges, ...live.badges])],
    magazineCapacity: Math.max(stored.magazineCapacity, world.run.arsenal.capacity),
  };
  storage.write(STORAGE_KEYS.hangar, next);
  return next;
}
