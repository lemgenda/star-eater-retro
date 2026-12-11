/**
 * Cloud progress (design Sections 6 and 7.5): the hangar profile and the
 * campaign meta kept per account. Every write is a merge that takes the
 * larger value, so two devices never undo each other and an import never
 * lowers anything.
 */
import { emptyProgress, hangarWireSchema, mergeProgress, metaWireSchema, type Progress } from '../../../../shared/progress-contract.ts';
import * as z from 'zod';
import type { SqlDatabase } from '../env.ts';
import { log } from '../services/log.ts';

const rowSchema = z.object({ hangar_json: z.string(), meta_json: z.string() });

/** A stored column that fails to parse (or the initial '{}') reads as empty. */
function parseStored<T>(json: string, schema: z.ZodType<T>, fallback: T, userId: string, column: string): T {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch (error) {
    log('warning', 'progress.badJson', { userId, column, message: error instanceof Error ? error.message : String(error) });
    return fallback;
  }
  const parsed = schema.safeParse(raw);
  return parsed.success ? parsed.data : fallback;
}

export async function loadProgress(db: SqlDatabase, userId: string): Promise<Progress> {
  const empty = emptyProgress();
  const row = await db.prepare('SELECT hangar_json, meta_json FROM profiles WHERE user_id = ?').bind(userId).first();
  if (row === null) return empty;
  const { hangar_json, meta_json } = rowSchema.parse(row);
  return {
    hangar: parseStored(hangar_json, hangarWireSchema, empty.hangar, userId, 'hangar_json'),
    meta: parseStored(meta_json, metaWireSchema, empty.meta, userId, 'meta_json'),
  };
}

/**
 * Merge `incoming` into the stored progress and return the result. An
 * unlocked Endless also unlocks it on the account, which makes it an Ace.
 */
export async function mergeIntoProgress(db: SqlDatabase, userId: string, incoming: Progress, now: number): Promise<Progress> {
  const merged = mergeProgress(await loadProgress(db, userId), incoming);
  const statements = [
    db
      .prepare('UPDATE profiles SET hangar_json = ?, meta_json = ?, revision = revision + 1, updated_at = ? WHERE user_id = ?')
      .bind(JSON.stringify(merged.hangar), JSON.stringify(merged.meta), now, userId),
  ];
  if (merged.meta.endlessUnlocked) {
    statements.push(db.prepare('UPDATE users SET endless_unlocked = 1, updated_at = ? WHERE id = ? AND endless_unlocked = 0').bind(now, userId));
  }
  await db.batch(statements);
  return merged;
}
