/**
 * Statistics, streak and achievement routes (design Section 8, phase G).
 * Reports are checked against the play time they claim; achievements are
 * awarded from what the Worker accepted.
 */
import { showcaseSchema, statsReportSchema, type MyStats, type PublicStats, type StatsReportResult } from '../../../../shared/stats-contract.ts';
import { award, earnedOf, setShowcase, type AchievementFacts } from '../accounts/achievements.ts';
import { addActiveTime, addStats, checkDeltas, longestSessionOf, statsOf } from '../accounts/stats.ts';
import { streakOf, touchStreak } from '../accounts/streak.ts';
import { unlockTestShips } from '../accounts/test-ship-unlock.ts';
import { tokensOf } from '../accounts/tokens.ts';
import { getUser } from '../accounts/users.ts';
import type { SqlDatabase } from '../env.ts';
import { json } from '../services/http.ts';
import { hasTestShips, parse, requireRight, type AuthContext } from './account-context.ts';

async function factsOf(db: SqlDatabase, userId: string, now: number): Promise<AchievementFacts> {
  const [stats, streak, longestSessionS, tokens, user] = await Promise.all([
    statsOf(db, userId),
    streakOf(db, userId, now),
    longestSessionOf(db, userId),
    tokensOf(db, userId),
    getUser(db, userId),
  ]);
  return { stats, streak, longestSessionS, tokens, tester: user?.role === 'tester' };
}

/** Award what the account's current numbers meet; used after any change to them. */
export async function awardAchievements(db: SqlDatabase, userId: string, now: number): Promise<string[]> {
  return award(db, userId, await factsOf(db, userId, now), now);
}

/** POST /me/stats: add one page session's deltas; answers new achievements and opens the test ships. */
export async function postStats(ctx: AuthContext): Promise<Response> {
  const { user } = await requireRight(ctx, 'profile');
  const report = await parse(ctx.request, statsReportSchema);
  const now = ctx.deps.now();
  checkDeltas(report);
  await addActiveTime(ctx.deps.db, user.id, report, now);
  await addStats(ctx.deps.db, user.id, report);
  await touchStreak(ctx.deps.db, user.id, now);
  const earned = await awardAchievements(ctx.deps.db, user.id, now);
  if (user.role === 'tester') await unlockTestShips(ctx.deps.db, ctx.accounts, user.id);
  const after = await getUser(ctx.deps.db, user.id);
  const answer: StatsReportResult = { earned, testShips: after !== null && hasTestShips(after) };
  return json(answer);
}

/** GET /me/stats: the account's statistics page; signing in counts the day. */
export async function getStats(ctx: AuthContext): Promise<Response> {
  const { user } = await requireRight(ctx, 'profile');
  const now = ctx.deps.now();
  await touchStreak(ctx.deps.db, user.id, now);
  await awardAchievements(ctx.deps.db, user.id, now);
  const facts = await factsOf(ctx.deps.db, user.id, now);
  const body: MyStats = {
    stats: facts.stats,
    streak: facts.streak,
    longestSessionS: facts.longestSessionS,
    achievements: await earnedOf(ctx.deps.db, user.id),
  };
  return json(body);
}

/** PUT /me/achievements/showcase: the up to 3 badges shown on the profile. */
export async function putShowcase(ctx: AuthContext): Promise<Response> {
  const { user } = await requireRight(ctx, 'profile');
  const body = await parse(ctx.request, showcaseSchema);
  await setShowcase(ctx.deps.db, user.id, body.ids);
  return json({ ok: true });
}

/** The public statistics of a public profile. */
export async function publicStatsOf(db: SqlDatabase, userId: string, now: number): Promise<PublicStats> {
  const [stats, streak, earned] = await Promise.all([statsOf(db, userId), streakOf(db, userId, now), earnedOf(db, userId)]);
  const bosses = Object.entries(stats)
    .filter(([key]) => key.startsWith('bosses.'))
    .reduce((sum, [, value]) => sum + value, 0);
  return {
    kills: stats['kills.total'] ?? 0,
    activeS: stats['time.active'] ?? 0,
    bosses,
    streak,
    badges: earned.filter((e) => e.showcased).map((e) => e.id),
  };
}
