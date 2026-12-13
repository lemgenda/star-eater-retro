/**
 * The player's one Endless run (spec 20.2, owner decisions D-02 and D-03).
 * On this device the run is its snapshot at the latest level start: what
 * entering Endless resumes. A new run starts only on the player's
 * confirmation and resets components, capacities, unlocks, perks and (by
 * the data switch `run.resetMastery`) weapon mastery. Badges, achievements,
 * statistics and scores live elsewhere and are kept.
 *
 * The hangar profile no longer feeds an Endless run, with one exception:
 * the first run after this change (or an Endless save from before it)
 * takes the hangar's values once, so no player loses progress.
 */
import * as z from 'zod';
import type { EndlessRules } from '../config/endless-schema.ts';
import { EMPTY_HANGAR } from '../mastery/mastery-tracker.ts';
import { STORAGE_KEYS } from '../persistence/storage-keys.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import { runSnapshotSchema, type RunSnapshot } from '../saves/run-snapshot.ts';
import type { HangarProfile } from '../profile/hangar-profile.ts';
import type { HangarSnapshot } from '../world/types.ts';

const RECORD_VERSION = 1;

const recordSchema = z.object({
  version: z.literal(RECORD_VERSION),
  snapshot: runSnapshotSchema.nullable(),
  /** Whether the hangar's legacy values have moved into a run. */
  legacyMoved: z.boolean(),
});

type EndlessRecord = z.infer<typeof recordSchema>;

const FRESH: EndlessRecord = { version: RECORD_VERSION, snapshot: null, legacyMoved: false };

export class EndlessRun {
  readonly #storage: StoragePort;
  readonly #rules: EndlessRules['run'];

  constructor(storage: StoragePort, rules: EndlessRules['run']) {
    this.#storage = storage;
    this.#rules = rules;
  }

  #read(): EndlessRecord {
    return this.#storage.read(STORAGE_KEYS.endlessRun, recordSchema) ?? FRESH;
  }

  #write(record: EndlessRecord): void {
    this.#storage.write(STORAGE_KEYS.endlessRun, record);
  }

  /** The run on this device, at the start of its latest level. */
  get snapshot(): RunSnapshot | null {
    return this.#read().snapshot;
  }

  /** Keeps the run at a level start. Campaign snapshots are not the Endless run. */
  keep(snapshot: RunSnapshot): void {
    if (snapshot.mode !== 'endless') return;
    this.#write({ version: RECORD_VERSION, snapshot, legacyMoved: true });
  }

  /**
   * What the Endless run starts or resumes from. Before the legacy move,
   * the whole hangar; after it, nothing but the badges (and the mastery
   * counters, when the data keeps mastery across runs).
   */
  hangarFor(profile: HangarSnapshot): HangarSnapshot {
    if (!this.#read().legacyMoved) return profile;
    return {
      ...EMPTY_HANGAR,
      badges: [...profile.badges],
      counters: this.#rules.resetMastery ? EMPTY_HANGAR.counters : { ...profile.counters },
    };
  }

  /** What the hangar shows: the run's mastery, capacities and upgrades, with the account's badges. */
  hangarView(profile: HangarProfile): HangarProfile {
    const snap = this.snapshot;
    if (snap === null) {
      const start = this.hangarFor(profile);
      return { ...profile, ...start, counters: { ...start.counters }, badges: [...start.badges], ship: { ...start.ship } };
    }
    const health = snap.player.health;
    return {
      version: profile.version,
      counters: Object.fromEntries(Object.entries(snap.mastery.counters).map(([c, n]) => [c, Math.floor(n)])) as HangarProfile['counters'],
      badges: [...new Set([...profile.badges, ...snap.mastery.badges])],
      magazineCapacity: snap.arsenal.capacity,
      energyCapacity: snap.arsenal.energyCapacity,
      ship: health === null ? { ...EMPTY_HANGAR.ship } : { shieldMax: health.shieldMax, shieldRegen: health.shieldRegen, hullMax: health.hullMax },
    };
  }

  /** The player confirmed a new run: the stored one is gone. */
  forget(): void {
    this.#write({ version: RECORD_VERSION, snapshot: null, legacyMoved: true });
  }

  /**
   * Starts a new run: forgets the stored one and returns what the new run
   * starts from. The first run takes the hangar's legacy values.
   */
  begin(profile: HangarSnapshot): HangarSnapshot {
    const hangar = this.hangarFor(profile);
    this.forget();
    return hangar;
  }
}
