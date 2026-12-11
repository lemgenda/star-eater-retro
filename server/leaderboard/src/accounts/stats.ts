/**
 * Per-account statistics (design Section 8.1). A report adds deltas only
 * within the plausibility bound for its active time, and active time only
 * within the wall time of its page session, so forged numbers stay small.
 */
import * as z from 'zod';
import { ACTIVE_TIME_KEY, STAT_BURST_S, statRate, type StatsReport } from '../../../../shared/stats-contract.ts';
import type { SqlDatabase } from '../env.ts';
import { HttpError } from '../services/http.ts';

/** Clock skew and request latency allowed between reports, in seconds. */
const SESSION_SLACK_S = 10;

const sessionRowSchema = z.object({ user_id: z.string(), started_at: z.number().int(), active_s: z.number().int() });
const statRowSchema = z.object({ key: z.string(), value: z.number().int() });

/** Reject a report whose deltas outgrow its active time. */
export function checkDeltas(report: StatsReport): void {
  for (const [key, value] of Object.entries(report.deltas)) {
    const rate = statRate(key);
    if (rate === null || value > rate * (report.activeS + STAT_BURST_S)) {
      throw new HttpError(422, 'implausible', `Implausible stat ${key}`);
    }
  }
}

/** Add the report's active time to its page session, within the session's wall time. */
export async function addActiveTime(db: SqlDatabase, userId: string, report: StatsReport, now: number): Promise<void> {
  const row = await db.prepare('SELECT user_id, started_at, active_s FROM play_sessions WHERE id = ?').bind(report.sessionId).first();
  if (row === null) {
    if (report.activeS > SESSION_SLACK_S + STAT_BURST_S) throw new HttpError(422, 'implausible', 'A new session cannot report that much play');
    // The session started when its first report's play began.
    await db
      .prepare('INSERT INTO play_sessions (id, user_id, started_at, active_s, ended_at) VALUES (?, ?, ?, ?, ?)')
      .bind(report.sessionId, userId, now - report.activeS * 1000, report.activeS, now)
      .run();
    return;
  }
  const session = sessionRowSchema.parse(row);
  if (session.user_id !== userId) throw new HttpError(403, 'forbidden', 'This session belongs to another player');
  const wallS = (now - session.started_at) / 1000;
  if (session.active_s + report.activeS > wallS + SESSION_SLACK_S) throw new HttpError(422, 'implausible', 'More play than time passed');
  await db.prepare('UPDATE play_sessions SET active_s = active_s + ?, ended_at = ? WHERE id = ?').bind(report.activeS, now, report.sessionId).run();
}

/** Add the deltas and the active time to the account's sums. */
export async function addStats(db: SqlDatabase, userId: string, report: StatsReport): Promise<void> {
  const entries = Object.entries(report.deltas).filter(([, v]) => v > 0);
  if (report.activeS > 0) entries.push([ACTIVE_TIME_KEY, report.activeS]);
  if (entries.length === 0) return;
  await db.batch(
    entries.map(([key, value]) =>
      db
        .prepare('INSERT INTO stats (user_id, key, value) VALUES (?, ?, ?) ON CONFLICT (user_id, key) DO UPDATE SET value = value + excluded.value')
        .bind(userId, key, value),
    ),
  );
}

export async function statsOf(db: SqlDatabase, userId: string): Promise<Record<string, number>> {
  const { results } = await db.prepare('SELECT key, value FROM stats WHERE user_id = ?').bind(userId).all();
  return Object.fromEntries(results.map((r) => statRowSchema.parse(r)).map((r) => [r.key, r.value]));
}

export async function longestSessionOf(db: SqlDatabase, userId: string): Promise<number> {
  const row = await db.prepare('SELECT MAX(active_s) AS longest FROM play_sessions WHERE user_id = ?').bind(userId).first();
  return z.object({ longest: z.number().int().nullable() }).parse(row ?? { longest: null }).longest ?? 0;
}
