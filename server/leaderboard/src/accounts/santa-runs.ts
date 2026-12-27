/** The stored Santa Adventure runs: one row per player and season. */
import * as z from 'zod';
import { SANTA_BOARD_SIZE, type SantaReport, type SantaStatus } from '../../../../shared/santa-contract.ts';
import type { SqlDatabase } from '../env.ts';
import type { SantaCredit } from './santa-credit.ts';

const rowSchema = z.object({
  presents: z.number().int(),
  lives: z.number().int(),
  lives_day: z.number().int(),
  level: z.number().int(),
  run_id: z.string(),
  present_credit: z.number(),
  life_credit: z.number(),
  seen_at: z.number().int(),
  format: z.number().int().nullable(),
  data_json: z.string().nullable(),
});
export type SantaRow = z.infer<typeof rowSchema>;

export async function getSantaRun(db: SqlDatabase, season: string, userId: string): Promise<SantaRow | null> {
  const row = await db
    .prepare(
      'SELECT presents, lives, lives_day, level, run_id, present_credit, life_credit, seen_at, format, data_json FROM santa_runs WHERE season = ? AND user_id = ?',
    )
    .bind(season, userId)
    .first();
  return row === null ? null : rowSchema.parse(row);
}

export interface SantaVisit {
  readonly season: string;
  readonly userId: string;
  readonly runId: string;
  readonly lives: number;
  readonly day: number;
  readonly level: number;
}

/**
 * Begin a visit: the run now answers to `runId` alone, so an older tab can no
 * longer write. The time before it counts for nothing, and the credits stay.
 */
export async function openVisit(db: SqlDatabase, v: SantaVisit, now: number): Promise<void> {
  await db
    .prepare(
      'INSERT INTO santa_runs (season, user_id, lives, lives_day, level, run_id, run_started_at, seen_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ' +
        'ON CONFLICT (season, user_id) DO UPDATE SET lives = excluded.lives, lives_day = excluded.lives_day, run_id = excluded.run_id, ' +
        'run_started_at = excluded.run_started_at, seen_at = excluded.seen_at, updated_at = excluded.updated_at',
    )
    .bind(v.season, v.userId, v.lives, v.day, v.level, v.runId, now, now, now)
    .run();
}

/** Store a report. Presents never go down, and their time is when the count was first reached. False when another visit began. */
export async function writeReport(
  db: SqlDatabase,
  season: string,
  userId: string,
  report: SantaReport,
  lives: { readonly count: number; readonly day: number },
  credit: SantaCredit,
): Promise<boolean> {
  const { save } = report;
  const now = credit.seenAt;
  const kept = save === null ? '' : ', format = ?, game_ver = ?, data_json = ?';
  const written = await db
    .prepare(
      'UPDATE santa_runs SET presents_at = CASE WHEN ? > presents THEN ? ELSE presents_at END, presents = MAX(presents, ?), ' +
        `level = ?, lives = ?, lives_day = ?, present_credit = ?, life_credit = ?, seen_at = ?, updated_at = ?${kept} WHERE season = ? AND user_id = ? AND run_id = ?`,
    )
    .bind(
      report.presents,
      now,
      report.presents,
      report.level,
      lives.count,
      lives.day,
      credit.presents,
      credit.lives,
      now,
      now,
      ...(save === null ? [] : [save.format, save.gameVer, save.data]),
      season,
      userId,
      report.runId,
    )
    .run();
  return written.meta.changes === 1;
}

const boardRowSchema = z.object({ nickname: z.string(), presents: z.number().int(), level: z.number().int() });

/** Most Presents first; of equal counts, the one reached earlier. */
export async function santaBoard(db: SqlDatabase, season: string): Promise<SantaStatus['board']> {
  const { results } = await db
    .prepare(
      'SELECT u.nickname, s.presents, s.level FROM santa_runs s JOIN users u ON u.id = s.user_id ' +
        "WHERE s.season = ? AND s.presents > 0 AND u.status = 'active' ORDER BY s.presents DESC, s.presents_at ASC LIMIT ?",
    )
    .bind(season, SANTA_BOARD_SIZE)
    .all();
  return results.map((raw, i) => {
    const row = boardRowSchema.parse(raw);
    return { rank: i + 1, name: row.nickname, presents: row.presents, level: row.level };
  });
}
