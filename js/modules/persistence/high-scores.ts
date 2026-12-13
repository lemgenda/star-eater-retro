/** Device top 10 (spec 14, "This device" board). */
import * as z from 'zod';
import { NAME_MAX, gameModeSchema } from '../../../shared/leaderboard-contract.ts';
import { STORAGE_KEYS } from './storage-keys.ts';
import type { StoragePort } from './storage-port.ts';

export const LOCAL_LIMIT = 10;

export const localScoreSchema = z.object({
  name: z.string().max(NAME_MAX),
  score: z.int().min(0),
  level: z.int().min(1),
  mode: gameModeSchema,
  assist: z.boolean(),
  continues: z.int().min(0),
  date: z.int().nonnegative(),
});

export type LocalScore = z.infer<typeof localScoreSchema>;

const tableSchema = z.array(localScoreSchema).max(LOCAL_LIMIT);

export function loadHighScores(storage: StoragePort): LocalScore[] {
  return storage.read(STORAGE_KEYS.highScores, tableSchema) ?? [];
}

/** Insert, sort by score (then earlier date) and keep the top 10. */
export function insertScore(table: readonly LocalScore[], entry: LocalScore): { table: LocalScore[]; rank: number | null } {
  const next = [...table, entry].sort((a, b) => b.score - a.score || a.date - b.date).slice(0, LOCAL_LIMIT);
  const index = next.indexOf(entry);
  return { table: next, rank: index < 0 ? null : index + 1 };
}

export function recordHighScore(storage: StoragePort, entry: LocalScore): number | null {
  const { table, rank } = insertScore(loadHighScores(storage), entry);
  storage.write(STORAGE_KEYS.highScores, table);
  return rank;
}

export const deviceBest = (storage: StoragePort): LocalScore | null => loadHighScores(storage)[0] ?? null;
