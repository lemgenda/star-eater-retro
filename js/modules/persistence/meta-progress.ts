/** Device meta progress: Endless unlock, best level, bosses defeated. */
import * as z from 'zod';
import { STORAGE_KEYS } from './storage-keys.ts';
import type { StoragePort } from './storage-port.ts';

const metaSchema = z.object({
  endlessUnlocked: z.boolean(),
  bestLevel: z.int().min(0),
  bossesDefeated: z.int().min(0).max(5),
});

export type MetaProgress = z.infer<typeof metaSchema>;

const defaultMeta = (): MetaProgress => ({ endlessUnlocked: false, bestLevel: 0, bossesDefeated: 0 });

export const loadMeta = (storage: StoragePort): MetaProgress => storage.read(STORAGE_KEYS.meta, metaSchema) ?? defaultMeta();

export const resetMeta = (storage: StoragePort): void => {
  storage.write(STORAGE_KEYS.meta, defaultMeta());
};

export function updateMeta(storage: StoragePort, patch: { level: number; bosses: number; endless: boolean }): MetaProgress {
  const current = loadMeta(storage);
  const next: MetaProgress = {
    endlessUnlocked: current.endlessUnlocked || patch.endless,
    bestLevel: Math.max(current.bestLevel, patch.level),
    bossesDefeated: Math.max(current.bossesDefeated, Math.min(5, patch.bosses)),
  };
  storage.write(STORAGE_KEYS.meta, next);
  return next;
}
