/**
 * The whole profile of a player for admins (owner, 2026-12-28), whatever the
 * player shows to others. Every look is in the staff log. What anybody may see
 * comes from GET /profiles/:nickname.
 */
import type { StaffProfile } from '../../../../shared/accounts-contract.ts';
import { VISUAL_STYLE_IDS } from '../../../../shared/visual-styles.ts';
import { earnedOf } from '../accounts/achievements.ts';
import { audit } from '../accounts/audit.ts';
import { getPilot } from '../accounts/pilots.ts';
import { getProfileRow } from '../accounts/profiles.ts';
import { longestSessionOf, statsOf } from '../accounts/stats.ts';
import { streakOf } from '../accounts/streak.ts';
import { getUser } from '../accounts/users.ts';
import { HttpError, json } from '../services/http.ts';
import { tierOfUser, type AuthContext } from './account-context.ts';
import { pictureOf } from './pilot.ts';
import { requireStaff } from './staff-guard.ts';
import { publicStatsOf } from './stats.ts';

/** GET /admin/users/:id/profile */
export async function fullProfile(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'manageUsers');
  const { db } = ctx.deps;
  const now = ctx.deps.now();
  const user = await getUser(db, ctx.params[0] ?? '');
  const row = user === null ? null : await getProfileRow(db, user.id);
  if (user === null || row === null) throw new HttpError(404, 'notFound', 'No such pilot');
  const [stats, streak, longestSessionS, achievements, shown, pilot] = await Promise.all([
    statsOf(db, user.id),
    streakOf(db, user.id, now),
    longestSessionOf(db, user.id),
    earnedOf(db, user.id),
    publicStatsOf(db, user.id, now),
    getPilot(db, user.id, now),
  ]);
  await audit(db, actor.user.id, 'profile-view', user.id, now);
  const profile: StaffProfile = {
    nickname: user.nickname ?? '',
    public: row.public === 1,
    tier: tierOfUser(user),
    avatarSeed: row.avatar_seed,
    country: row.country,
    joinedAt: row.created_at,
    ageGroup: row.age_group,
    gender: row.gender,
    stats: shown,
    locale: row.locale ?? 'en',
    visualStyle: VISUAL_STYLE_IDS.find((id) => id === row.visual_style) ?? null,
    mine: { stats, streak, longestSessionS, achievements },
    pictures: pilot.pictures,
  };
  return json(profile, 200, { 'cache-control': 'no-store' });
}

/** GET /admin/users/:id/pictures/:picture */
export async function playerPicture(ctx: AuthContext): Promise<Response> {
  await requireStaff(ctx, 'manageUsers');
  const [userId = '', id = ''] = ctx.params;
  return pictureOf(ctx, userId, id, 'no-store');
}
