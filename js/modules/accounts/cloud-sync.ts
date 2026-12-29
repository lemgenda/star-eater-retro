/**
 * Keeps this device's hangar profile and campaign meta in step with the
 * account (design Section 7.5). The first sign-in on a device with local
 * progress asks once whether to add it to the account; after a yes (or on
 * a device with no progress) every sync is a merge that never lowers a
 * value, and the merged result is written back locally. After a no this
 * device keeps its own progress for that account. Another account on the
 * device has progress of its own (progress-owner.ts).
 */
import * as z from 'zod';
import type { Me } from '../../../shared/accounts-contract.ts';
import { emptyProgress, mergeProgress, progressSchema, type Progress } from '../../../shared/progress-contract.ts';
import { errorContext, logger } from '../core/logger.ts';
import { loadMeta } from '../persistence/meta-progress.ts';
import { STORAGE_KEYS } from '../persistence/storage-keys.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import { loadProfile, PROFILE_VERSION, toSnapshot } from '../profile/hangar-profile.ts';
import { claimProgress } from './progress-owner.ts';
import type { ProgressApi } from './progress-api.ts';

export type SyncChoice = 'sync' | 'local';
const choicesSchema = z.record(z.string(), z.enum(['sync', 'local']));

/** This device's progress in the wire shape. */
export function localProgress(storage: StoragePort): Progress {
  const p = loadProfile(storage);
  return progressSchema.parse({ hangar: toSnapshot(p), meta: loadMeta(storage) });
}

function writeLocalProgress(storage: StoragePort, progress: Progress): void {
  storage.write(STORAGE_KEYS.hangar, { version: PROFILE_VERSION, ...progress.hangar });
  storage.write(STORAGE_KEYS.meta, progress.meta);
}

/** Whether this device has anything worth importing. */
export function hasLocalProgress(storage: StoragePort): boolean {
  return JSON.stringify(localProgress(storage)) !== JSON.stringify(emptyProgress());
}

export interface CloudSyncOptions {
  readonly api: ProgressApi;
  readonly storage: StoragePort;
  /** Ask the player once whether to add this device's progress; true means yes. */
  readonly askImport: () => Promise<boolean>;
  /** Local progress changed after a merge (for example Endless became unlocked). */
  readonly onMerged: () => void;
}

export class CloudSync {
  readonly #o: CloudSyncOptions;
  #account: string | null = null;

  constructor(options: CloudSyncOptions) {
    this.#o = options;
  }

  /** Called on every sign-in and sign-out. */
  async signedIn(me: Me | null): Promise<void> {
    this.#account = null;
    if (me?.rights.includes('cloudProgress') !== true) return;
    const key = me.nickname.toLowerCase();
    if (claimProgress(this.#o.storage, me.id ?? key)) this.#o.onMerged();
    let choice = this.#choices()[key];
    if (choice === undefined) {
      choice = !hasLocalProgress(this.#o.storage) || (await this.#o.askImport()) ? 'sync' : 'local';
      this.#o.storage.write(STORAGE_KEYS.cloudSync, { ...this.#choices(), [key]: choice });
    }
    if (choice === 'local') return;
    this.#account = key;
    await this.push();
  }

  /** Merge local progress into the account and take the result; no-op while not syncing. */
  async push(): Promise<void> {
    if (this.#account === null) return;
    try {
      const merged = await this.#o.api.merge(localProgress(this.#o.storage));
      // Play may have gone on while the answer was under way.
      writeLocalProgress(this.#o.storage, mergeProgress(merged, localProgress(this.#o.storage)));
      this.#o.onMerged();
    } catch (error) {
      logger.warning('cloudSync.failed', errorContext(error));
    }
  }

  #choices(): Record<string, SyncChoice> {
    return this.#o.storage.read(STORAGE_KEYS.cloudSync, choicesSchema) ?? {};
  }
}
