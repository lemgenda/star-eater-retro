/**
 * Achievements (design Section 8.3). The Worker awards them from the
 * numbers it accepted itself (stats, streak, longest session, tokens), so
 * a forged client cannot award a badge without forging the stats too.
 */
import * as z from 'zod';
import { ACHIEVEMENTS, type AchievementCondition, type Earned, type Streak } from '../../../../shared/stats-contract.ts';
import type { TokenPurse } from '../../../../shared/progress-contract.ts';
import type { SqlDatabase } from '../env.ts';
import { HttpError } from '../services/http.ts';

/** What the conditions read. */
export interface AchievementFacts {
  readonly stats: Readonly<Record<string, number>>;
  readonly streak: Streak;
  readonly longestSessionS: number;
  readonly tokens: TokenPurse;
  /** A beta tester right now; the badge stays when the test ends. */
  readonly tester: boolean;
}

function meets(condition: AchievementCondition, facts: AchievementFacts): boolean {
  switch (condition.type) {
    case 'stat':
      return (facts.stats[condition.key] ?? 0) >= condition.atLeast;
    case 'ratio': {
      const shots = facts.stats[condition.shots] ?? 0;
      return shots >= condition.minShots && (facts.stats[condition.hits] ?? 0) / shots >= condition.atLeast;
    }
    case 'streak':
      return facts.streak.best >= condition.atLeast;
    case 'session':
      return facts.longestSessionS >= condition.atLeastS;
    case 'tokens':
      return facts.tokens.save >= condition.save && facts.tokens.load >= condition.load;
    case 'tester':
      return facts.tester;
  }
}

const earnedRowSchema = z.object({ achievement: z.string(), earned_at: z.number().int(), showcased: z.number().int() });

export async function earnedOf(db: SqlDatabase, userId: string): Promise<Earned[]> {
  const { results } = await db
    .prepare('SELECT achievement, earned_at, showcased FROM user_achievements WHERE user_id = ? ORDER BY earned_at, achievement')
    .bind(userId)
    .all();
  return results.map((r) => earnedRowSchema.parse(r)).map((r) => ({ id: r.achievement, earnedAt: r.earned_at, showcased: r.showcased === 1 }));
}

/** Award every achievement the facts now meet; answers the newly earned ids. */
export async function award(db: SqlDatabase, userId: string, facts: AchievementFacts, now: number): Promise<string[]> {
  const had = new Set((await earnedOf(db, userId)).map((e) => e.id));
  const fresh = ACHIEVEMENTS.filter((a) => !had.has(a.id) && meets(a.condition, facts)).map((a) => a.id);
  if (fresh.length > 0) {
    await db.batch(
      fresh.map((id) =>
        db.prepare('INSERT OR IGNORE INTO user_achievements (user_id, achievement, earned_at) VALUES (?, ?, ?)').bind(userId, id, now),
      ),
    );
  }
  return fresh;
}

/** Show exactly `ids` on the profile; every id must be earned. */
export async function setShowcase(db: SqlDatabase, userId: string, ids: readonly string[]): Promise<void> {
  const earned = new Set((await earnedOf(db, userId)).map((e) => e.id));
  if (!ids.every((id) => earned.has(id))) throw new HttpError(422, 'badRequest', 'Only earned badges can be shown');
  await db.batch([
    db.prepare('UPDATE user_achievements SET showcased = 0 WHERE user_id = ?').bind(userId),
    ...ids.map((id) => db.prepare('UPDATE user_achievements SET showcased = 1 WHERE user_id = ? AND achievement = ?').bind(userId, id)),
  ]);
}
