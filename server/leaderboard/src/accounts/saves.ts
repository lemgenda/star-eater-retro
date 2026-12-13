/**
 * Save slots (design Section 6): autosaves (phase E) and the manual slots
 * of Save and Load Tokens (phase F). A save stores the game's
 * snapshot as opaque JSON next to the facts the Worker checked: mode,
 * level, score, bosses, play time and continues. Writes name the revision
 * they replace, so two devices never overwrite each other silently.
 */
import * as z from 'zod';
import type { SaveFacts, SaveSlot, SaveSummary } from '../../../../shared/progress-contract.ts';
import { SAVE_SLOTS } from '../../../../shared/progress-contract.ts';
import type { SqlDatabase } from '../env.ts';

const summaryRowSchema = z.object({
  slot: z.enum(SAVE_SLOTS),
  mode: z.enum(['campaign', 'endless']),
  revision: z.number().int(),
  format: z.number().int(),
  game_ver: z.string(),
  level: z.number().int(),
  score: z.number().int(),
  saved_at: z.number().int(),
});

const fullRowSchema = summaryRowSchema.extend({
  data_json: z.string(),
  bosses: z.number().int(),
  duration_s: z.number().int(),
  continues: z.number().int(),
  loads: z.number().int(),
});

export type SaveRow = z.infer<typeof fullRowSchema>;

export async function listSaves(db: SqlDatabase, userId: string): Promise<SaveSummary[]> {
  const { results } = await db
    .prepare('SELECT slot, mode, revision, format, game_ver, level, score, saved_at FROM saves WHERE user_id = ? ORDER BY slot')
    .bind(userId)
    .all();
  return results.map((r) => {
    const row = summaryRowSchema.parse(r);
    return { slot: row.slot, mode: row.mode, revision: row.revision, format: row.format, gameVer: row.game_ver, level: row.level, score: row.score, savedAt: row.saved_at };
  });
}

export async function getSave(db: SqlDatabase, userId: string, slot: SaveSlot): Promise<SaveRow | null> {
  const row = await db
    .prepare(
      'SELECT slot, revision, format, game_ver, level, score, saved_at, mode, data_json, bosses, duration_s, continues, loads FROM saves WHERE user_id = ? AND slot = ?',
    )
    .bind(userId, slot)
    .first();
  return row === null ? null : fullRowSchema.parse(row);
}

/** Empties a slot; answers whether it held a save. */
export async function deleteSave(db: SqlDatabase, userId: string, slot: SaveSlot): Promise<boolean> {
  const result = await db.prepare('DELETE FROM saves WHERE user_id = ? AND slot = ?').bind(userId, slot).run();
  return result.meta.changes > 0;
}

export interface SaveRecord {
  readonly slot: SaveSlot;
  readonly format: number;
  readonly gameVer: string;
  readonly data: string;
  readonly facts: SaveFacts;
  readonly loads: number;
}

/**
 * Write when the slot is still at `revision` (0: empty). Returns the new
 * revision, or null when another device wrote first.
 */
export async function writeSave(db: SqlDatabase, userId: string, record: SaveRecord, revision: number, now: number): Promise<number | null> {
  const f = record.facts;
  const values = [record.format, record.gameVer, record.data, now, f.level, f.score, f.bosses, f.durationS, f.continues, record.loads, f.mode] as const;
  const result =
    revision === 0
      ? await db
          .prepare(
            'INSERT OR IGNORE INTO saves (user_id, slot, revision, format, game_ver, data_json, saved_at, level, score, bosses, duration_s, continues, loads, mode) VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          )
          .bind(userId, record.slot, ...values)
          .run()
      : await db
          .prepare(
            'UPDATE saves SET revision = revision + 1, format = ?, game_ver = ?, data_json = ?, saved_at = ?, level = ?, score = ?, bosses = ?, duration_s = ?, continues = ?, loads = ?, mode = ? WHERE user_id = ? AND slot = ? AND revision = ?',
          )
          .bind(...values, userId, record.slot, revision)
          .run();
  return result.meta.changes === 1 ? revision + 1 : null;
}

/** Bind an unbound run to its player; false when it belongs to someone else. */
export async function claimRun(db: SqlDatabase, runId: string, userId: string): Promise<boolean> {
  await db.prepare('UPDATE runs SET user_id = ? WHERE id = ? AND user_id IS NULL').bind(userId, runId).run();
  const row = await db.prepare('SELECT user_id FROM runs WHERE id = ?').bind(runId).first();
  return row !== null && row['user_id'] === userId;
}
