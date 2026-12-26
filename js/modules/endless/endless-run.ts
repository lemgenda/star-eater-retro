/**
 * One Endless run per player (spec 20.2, owner decisions D-02 and D-03):
 * the run lifecycle owner. The run is mirrored on this device as the
 * snapshot of its latest level start; entering Endless resumes it, and
 * only the confirmed "New Endless run" action starts over.
 *
 * With `run.resetMastery` on (data/endless.json), mastery counters,
 * capacities and ship upgrades belong to the run: a new run starts from
 * none of them, and only badges carry over. The hangar profile keeps its
 * older values (read, merged, never lowered) but no longer grows them.
 * The first Endless run on a device that has no mirror yet carries those
 * older values over, so no player loses progress when this ships.
 */
import * as z from 'zod';
import type { EndlessRules } from '../config/endless-schema.ts';
import type { GameConfig } from '../config/game-config.ts';
import { noComponents, type ComponentLevels } from './components.ts';
import { EMPTY_HANGAR } from '../mastery/mastery-tracker.ts';
import { STORAGE_KEYS } from '../persistence/storage-keys.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import { ELITE_BADGE } from '../../../shared/pilot-rank.ts';
import { fullyUpgraded } from '../profile/elite-ace.ts';
import { loadProfile, recordBadge, recordBadges, recordRun, toSnapshot } from '../profile/hangar-profile.ts';
import { runSnapshotSchema, SNAPSHOT_FORMAT, snapshotFormatSchema, snapshotLevels, type RunSnapshot } from '../saves/run-snapshot.ts';
import type { GameMode, HangarSnapshot, World } from '../world/types.ts';

/** The mirror: the run's latest level start, or null right after a confirmed new run. */
const mirrorSchema = z.object({ format: snapshotFormatSchema, snapshot: runSnapshotSchema.nullable() });

/** How a run begins, which decides what it starts with. */
export type RunStart = 'campaign' | 'newEndless' | 'resume';

export const runStartOf = (mode: GameMode, resuming: boolean): RunStart =>
  resuming ? 'resume' : mode === 'endless' ? 'newEndless' : 'campaign';

/** The stored Endless run, or null when there is none to resume. */
export function loadEndlessRun(storage: StoragePort): RunSnapshot | null {
  return storage.read(STORAGE_KEYS.endlessRun, mirrorSchema)?.snapshot ?? null;
}

/** Whether a run exists to resume: the condition for "New Endless run". */
export const hasEndlessRun = (storage: StoragePort): boolean => loadEndlessRun(storage) !== null;

/** Keep `snapshot` as the run's latest level start. Only runs started in Endless are the Endless run. */
export function saveEndlessRun(storage: StoragePort, snapshot: RunSnapshot): void {
  if (snapshot.startMode !== 'endless') return;
  storage.write(STORAGE_KEYS.endlessRun, { format: SNAPSHOT_FORMAT, snapshot });
}

/**
 * The confirmed "New Endless run": the stored run is dropped, and the
 * next run starts from nothing but badges. Badges, achievements,
 * statistics and scores live elsewhere and are untouched.
 */
export function resetEndlessRun(storage: StoragePort): void {
  storage.write(STORAGE_KEYS.endlessRun, { format: SNAPSHOT_FORMAT, snapshot: null });
}

/** What a run starts with from the hangar profile. */
export function hangarForRun(storage: StoragePort, rules: EndlessRules, start: RunStart): HangarSnapshot {
  const stored = toSnapshot(loadProfile(storage));
  if (!rules.run.resetMastery) return stored;
  const neverHadRun = storage.read(STORAGE_KEYS.endlessRun, mirrorSchema) === null;
  if (start === 'newEndless' && neverHadRun) return stored;
  return { ...EMPTY_HANGAR, badges: stored.badges };
}

/** Keep what a run earned: badges only while mastery belongs to the run, everything as before otherwise. */
export function keepRunProgress(storage: StoragePort, world: World): void {
  if (world.run.santa !== null) {
    // The upgrades of Santa Adventure are lent: only its badges are earned.
    recordBadges(storage, world);
    return;
  }
  if (world.config.endless.run.resetMastery) recordBadges(storage, world);
  else recordRun(storage, world);
  if (fullyUpgraded(world)) recordBadge(storage, ELITE_BADGE);
}

/** What the Hangar screen shows: the current Endless run's mastery and capacities, and every badge. */
export function hangarView(storage: StoragePort, rules: EndlessRules): HangarSnapshot {
  const stored = toSnapshot(loadProfile(storage));
  if (!rules.run.resetMastery) return stored;
  const run = loadEndlessRun(storage);
  if (run === null) return { ...EMPTY_HANGAR, badges: stored.badges };
  return {
    counters: Object.fromEntries(Object.entries(run.mastery.counters).map(([k, v]) => [k, Math.floor(v)])) as HangarSnapshot['counters'],
    badges: [...new Set([...stored.badges, ...run.mastery.badges])],
    magazineCapacity: run.arsenal.capacity,
    energyCapacity: run.arsenal.energyCapacity,
    ship: EMPTY_HANGAR.ship,
  };
}

/** The component levels of the current Endless run, for the Hangar screen; none without a run. */
export function hangarLevels(storage: StoragePort, config: GameConfig): ComponentLevels {
  const run = loadEndlessRun(storage);
  return run === null ? noComponents() : snapshotLevels(config, run);
}
