/** The ship setups saved for the game: the newest row is in use, older ones are the log and the way back. */
import * as z from 'zod';
import { gameSetupSchema, type GameSetup, type SetupVersion } from '../../../../shared/game-setup.ts';
import type { SqlDatabase } from '../env.ts';
import { log } from '../services/log.ts';

const LIST_MAX = 20;

const setupRowSchema = z.object({ setup_json: z.string().nullable() });

const versionRowSchema = z.object({
  id: z.number().int(),
  by: z.string().nullable(),
  created_at: z.number().int(),
  restored_from: z.number().int().nullable(),
  original: z.number().int(),
});

/** The setup in a row; one that no longer fits this version of the game counts as none. */
function setupOf(row: Record<string, unknown> | null): GameSetup | null {
  if (row === null) return null;
  const text = setupRowSchema.parse(row).setup_json;
  if (text === null) return null;
  const parsed = gameSetupSchema.safeParse(JSON.parse(text));
  if (!parsed.success) log('warning', 'gameSetup.outdated', { issues: parsed.error.issues.length });
  return parsed.data ?? null;
}

export async function currentSetup(db: SqlDatabase): Promise<GameSetup | null> {
  return setupOf(await db.prepare('SELECT setup_json FROM game_setups ORDER BY id DESC LIMIT 1').first());
}

export async function setupVersions(db: SqlDatabase): Promise<SetupVersion[]> {
  const { results } = await db
    .prepare(
      'SELECT g.id, u.nickname AS by, g.created_at, g.restored_from, g.setup_json IS NULL AS original FROM game_setups g LEFT JOIN users u ON u.id = g.created_by ORDER BY g.id DESC LIMIT ?',
    )
    .bind(LIST_MAX)
    .all();
  return results.map((raw) => {
    const row = versionRowSchema.parse(raw);
    return { id: row.id, by: row.by, createdAt: row.created_at, restoredFrom: row.restored_from, original: row.original === 1 };
  });
}

export async function saveSetup(db: SqlDatabase, setup: GameSetup | null, actorId: string, now: number): Promise<void> {
  await db
    .prepare('INSERT INTO game_setups (setup_json, created_by, created_at) VALUES (?, ?, ?)')
    .bind(setup === null ? null : JSON.stringify(setup), actorId, now)
    .run();
}

/** Bring an older version back as the newest: 'missing' without one, 'outdated' when the game cannot use it any more. */
export async function restoreSetup(db: SqlDatabase, id: number, actorId: string, now: number): Promise<'restored' | 'missing' | 'outdated'> {
  const row = await db.prepare('SELECT setup_json FROM game_setups WHERE id = ?').bind(id).first();
  if (row === null) return 'missing';
  if (setupRowSchema.parse(row).setup_json !== null && setupOf(row) === null) return 'outdated';
  await db
    .prepare('INSERT INTO game_setups (setup_json, restored_from, created_by, created_at) SELECT setup_json, id, ?, ? FROM game_setups WHERE id = ?')
    .bind(actorId, now, id)
    .run();
  return 'restored';
}
