/**
 * One Endless run per player (spec 20.2, owner decision D-02). The run is
 * mirrored on this device as the snapshot of its latest level start; entering
 * Endless resumes it, and only the confirmed "New Endless run" action starts
 * over.
 *
 * Upgrades do not belong to the run (owner, 2026-12-28): mastery, ship
 * components, capacities and the Alien Laser grow in the hangar profile, from
 * the campaign and Endless together, and every run starts with them.
 */
import * as z from 'zod';
import type { GameConfig } from '../config/game-config.ts';
import { EMPTY_HANGAR } from '../mastery/mastery-tracker.ts';
import { STORAGE_KEYS } from '../persistence/storage-keys.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import { ELITE_BADGE } from '../../../shared/pilot-rank.ts';
import type { MasteryCounter } from '../../../shared/progress-contract.ts';
import { fullyUpgraded } from '../profile/elite-ace.ts';
import { loadProfile, mergeIntoProfile, recordBadge, recordBadges, recordMasteryDelta, recordRun, toSnapshot } from '../profile/hangar-profile.ts';
import { runSnapshotSchema, SNAPSHOT_FORMAT, snapshotFormatSchema, snapshotUpgrades, type RunSnapshot } from '../saves/run-snapshot.ts';
import type { HangarSnapshot, World } from '../world/types.ts';

/** The mirror: the run's latest level start, or null right after a confirmed new run. */
const mirrorSchema = z.object({ format: snapshotFormatSchema, snapshot: runSnapshotSchema.nullable() });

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
 * The confirmed "New Endless run": the stored run is dropped. Upgrades,
 * badges, achievements, statistics and scores live elsewhere and are untouched.
 */
export function resetEndlessRun(storage: StoragePort): void {
  storage.write(STORAGE_KEYS.endlessRun, { format: SNAPSHOT_FORMAT, snapshot: null });
}

/**
 * A run stored before v0.120.0 held the only copy of its upgrades: they join
 * the hangar profile at the start of the game. Nothing goes down, so doing it
 * again changes nothing.
 */
export function adoptRunUpgrades(storage: StoragePort, config: GameConfig): void {
  const run = loadEndlessRun(storage);
  if (run !== null) mergeIntoProfile(storage, snapshotUpgrades(config, run));
}

/** What every run of the campaign and Endless starts with. */
export const hangarForRun = (storage: StoragePort): HangarSnapshot => toSnapshot(loadProfile(storage));

/** Santa Adventure and a test ship lend their own upgrades: the player brings only badges. */
export const hangarForLentShip = (storage: StoragePort): HangarSnapshot => ({ ...EMPTY_HANGAR, badges: loadProfile(storage).badges });

/** Keep what a run earned. In Santa Adventure, real mastery uses add onto the hangar without copying lent ship parts. */
export function keepRunProgress(storage: StoragePort, world: World, santaSaved?: Record<MasteryCounter, number>): void {
  if (world.run.santa !== null) {
    if (santaSaved === undefined) recordBadges(storage, world);
    else recordMasteryDelta(storage, world, santaSaved);
    return;
  }
  recordRun(storage, world);
  if (fullyUpgraded(world)) recordBadge(storage, ELITE_BADGE);
}
