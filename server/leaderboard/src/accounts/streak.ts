/**
 * Daily login streak (design Section 8.2): a day counts when the player
 * signs in or reports play; consecutive days extend the streak, a missed
 * day resets it, and the best streak is kept. Days are counted in one time
 * zone for everyone (decision 8).
 */
import * as z from 'zod';
import { STREAK_TIME_ZONE, type Streak } from '../../../../shared/stats-contract.ts';
import type { SqlDatabase } from '../env.ts';

const DAY_FORMAT = new Intl.DateTimeFormat('en-CA', { timeZone: STREAK_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });

/** 'YYYY-MM-DD' of `ms` in the streak time zone. */
export const streakDay = (ms: number): string => DAY_FORMAT.format(new Date(ms));

/** Whole days from `from` to `to`, both 'YYYY-MM-DD'. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

const rowSchema = z.object({ last_day: z.string(), streak: z.number().int(), best_streak: z.number().int() });

export async function streakOf(db: SqlDatabase, userId: string, now: number): Promise<Streak> {
  const row = await db.prepare('SELECT last_day, streak, best_streak FROM daily_logins WHERE user_id = ?').bind(userId).first();
  if (row === null) return { current: 0, best: 0 };
  const parsed = rowSchema.parse(row);
  // A streak whose last day is before yesterday is already broken.
  const current = daysBetween(parsed.last_day, streakDay(now)) <= 1 ? parsed.streak : 0;
  return { current, best: parsed.best_streak };
}

/** Count today for the player; answers the streak after it. */
export async function touchStreak(db: SqlDatabase, userId: string, now: number): Promise<Streak> {
  const today = streakDay(now);
  const row = await db.prepare('SELECT last_day, streak, best_streak FROM daily_logins WHERE user_id = ?').bind(userId).first();
  if (row === null) {
    await db.prepare('INSERT OR IGNORE INTO daily_logins (user_id, last_day, streak, best_streak) VALUES (?, ?, 1, 1)').bind(userId, today).run();
    return { current: 1, best: 1 };
  }
  const parsed = rowSchema.parse(row);
  const gap = daysBetween(parsed.last_day, today);
  if (gap <= 0) return { current: parsed.streak, best: parsed.best_streak };
  const current = gap === 1 ? parsed.streak + 1 : 1;
  const best = Math.max(parsed.best_streak, current);
  await db
    .prepare('UPDATE daily_logins SET last_day = ?, streak = ?, best_streak = ? WHERE user_id = ? AND last_day = ?')
    .bind(today, current, best, userId, parsed.last_day)
    .run();
  return { current, best };
}
