/**
 * Whose progress this device holds. Upgrades, campaign progress and the
 * Survival run belong to a player, so when another account signs in on the
 * same device, the progress of the one before is put aside until they return.
 */
import * as z from 'zod';
import { resetEndlessRun } from '../endless/endless-run.ts';
import { STORAGE_KEYS } from '../persistence/storage-keys.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import { resetMeta } from '../persistence/meta-progress.ts';
import { defaultProfile } from '../profile/hangar-profile.ts';

const OWNED = ['hangar', 'meta', 'endlessRun'] as const;

const ownersSchema = z.object({
  /** The account the progress in use belongs to. */
  current: z.string(),
  /** What the other accounts left here, as it was stored. */
  aside: z.record(z.string(), z.partialRecord(z.enum(OWNED), z.unknown())),
});

/**
 * `account` is playing here now. Progress nobody owns yet becomes theirs to
 * keep or import. Returns true when the progress in use was changed.
 */
export function claimProgress(storage: StoragePort, account: string): boolean {
  const owners = storage.read(STORAGE_KEYS.progressOwner, ownersSchema);
  if (owners === null || owners.current === account) {
    if (owners === null) storage.write(STORAGE_KEYS.progressOwner, { current: account, aside: {} });
    return false;
  }
  const left = Object.fromEntries(OWNED.map((id) => [id, storage.read(STORAGE_KEYS[id], z.unknown())]));
  const { [account]: own, ...others } = owners.aside;
  storage.write(STORAGE_KEYS.progressOwner, { current: account, aside: { ...others, [owners.current]: left } });
  storage.write(STORAGE_KEYS.hangar, defaultProfile());
  resetMeta(storage);
  resetEndlessRun(storage);
  for (const id of OWNED) {
    const value = own?.[id] ?? null;
    if (value !== null) storage.write(STORAGE_KEYS[id], value);
  }
  return true;
}
