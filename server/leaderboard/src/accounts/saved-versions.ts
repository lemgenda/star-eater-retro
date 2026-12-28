/**
 * What admins publish for every player, as rows that are never changed: the
 * newest is in use, older ones are the log and the way back. A NULL value is
 * the one in the game's own files.
 */
import * as z from 'zod';
import type { SavedVersion } from '../../../../shared/version-list.ts';
import type { SqlDatabase } from '../env.ts';
import { log } from '../services/log.ts';

const LIST_MAX = 20;

/** A table of versions and the column that holds the value as JSON. */
export type VersionTable = { readonly table: 'game_setups'; readonly column: 'setup_json' } | { readonly table: 'difficulty_presets'; readonly column: 'settings_json' };

const valueRowSchema = z.object({ value: z.string().nullable() });

const versionRowSchema = z.object({
  id: z.number().int(),
  by: z.string().nullable(),
  created_at: z.number().int(),
  restored_from: z.number().int().nullable(),
  original: z.number().int(),
});

export class SavedVersions<T> {
  readonly #at: VersionTable;
  readonly #schema: z.ZodType<T>;

  constructor(at: VersionTable, schema: z.ZodType<T>) {
    this.#at = at;
    this.#schema = schema;
  }

  /** The value in a row; one that no longer fits this version of the game counts as none. */
  #valueOf(row: Record<string, unknown> | null): T | null {
    if (row === null) return null;
    const { value } = valueRowSchema.parse(row);
    if (value === null) return null;
    const parsed = this.#schema.safeParse(JSON.parse(value));
    if (!parsed.success) log('warning', 'savedVersion.outdated', { table: this.#at.table, issues: parsed.error.issues.length });
    return parsed.data ?? null;
  }

  async current(db: SqlDatabase): Promise<T | null> {
    const { table, column } = this.#at;
    return this.#valueOf(await db.prepare(`SELECT ${column} AS value FROM ${table} ORDER BY id DESC LIMIT 1`).first());
  }

  async list(db: SqlDatabase): Promise<SavedVersion[]> {
    const { table, column } = this.#at;
    const { results } = await db
      .prepare(
        `SELECT v.id, u.nickname AS by, v.created_at, v.restored_from, v.${column} IS NULL AS original FROM ${table} v LEFT JOIN users u ON u.id = v.created_by ORDER BY v.id DESC LIMIT ?`,
      )
      .bind(LIST_MAX)
      .all();
    return results.map((raw) => {
      const row = versionRowSchema.parse(raw);
      return { id: row.id, by: row.by, createdAt: row.created_at, restoredFrom: row.restored_from, original: row.original === 1 };
    });
  }

  async save(db: SqlDatabase, value: T | null, actorId: string, now: number): Promise<void> {
    const { table, column } = this.#at;
    await db
      .prepare(`INSERT INTO ${table} (${column}, created_by, created_at) VALUES (?, ?, ?)`)
      .bind(value === null ? null : JSON.stringify(value), actorId, now)
      .run();
  }

  /** Bring an older version back as the newest: 'missing' without one, 'outdated' when the game cannot use it any more. */
  async restore(db: SqlDatabase, id: number, actorId: string, now: number): Promise<'restored' | 'missing' | 'outdated'> {
    const { table, column } = this.#at;
    const row = await db.prepare(`SELECT ${column} AS value FROM ${table} WHERE id = ?`).bind(id).first();
    if (row === null) return 'missing';
    if (valueRowSchema.parse(row).value !== null && this.#valueOf(row) === null) return 'outdated';
    await db
      .prepare(`INSERT INTO ${table} (${column}, restored_from, created_by, created_at) SELECT ${column}, id, ?, ? FROM ${table} WHERE id = ?`)
      .bind(actorId, now, id)
      .run();
    return 'restored';
  }
}
