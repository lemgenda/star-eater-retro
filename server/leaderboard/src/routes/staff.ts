/**
 * Staff routes (design Sections 5 and 13, phase D). Moderators search
 * users, ban and unban, give ranks and hide scores; admins also give tokens, change roles, invite
 * and delete users, send password resets, reset a second factor and read
 * the audit log. Every action is audited.
 */
import {
  banRequestSchema,
  hideScoreRequestSchema,
  inviteRequestSchema,
  rankChangeSchema,
  roleChangeSchema,
  tierOf,
  type AuditEntry,
  type StaffUser,
  type StaffUserDetail,
} from '../../../../shared/accounts-contract.ts';
import { isStaffRole } from '../../../../shared/roles.ts';
import { tokenGiftSchema } from '../../../../shared/account-tokens.ts';
import { anonymiseAccount } from '../accounts/account-deletion.ts';
import { audit } from '../accounts/audit.ts';
import { checkEmailSend } from '../accounts/auth-limits.ts';
import { activeBan, banUser, liftBan } from '../accounts/bans.ts';
import { clearMfa } from '../accounts/mfa.ts';
import { sha256Hex } from '../accounts/secrets.ts';
import {
  adminCount,
  auditEntries,
  banHistory,
  getListRow,
  recentScores,
  searchUsers,
  setGivenRank,
  setRole,
  setScoreHidden,
  type StaffListRow,
} from '../accounts/staff-queries.ts';
import { accountTokens, giveToken } from '../accounts/token-gifts.ts';
import { createPendingUser, findUserByEmailHash, getUser } from '../accounts/users.ts';
import { HttpError, json } from '../services/http.ts';
import { parse, sendLink, step, type AuthContext, type SignedIn } from './account-context.ts';
import { requireStaff } from './staff-guard.ts';
import { DAY_MS } from '../../../../shared/durations.ts';

const SEARCH_MAX = 64;

const toStaffUser = (row: StaffListRow): StaffUser => ({
  id: row.id,
  nickname: row.nickname,
  role: row.role,
  tier: tierOf({ role: row.role, endlessUnlocked: row.endless_unlocked === 1, givenRank: row.given_rank }),
  givenRank: row.given_rank,
  status: row.status,
  createdAt: row.created_at,
});

async function target(ctx: AuthContext): Promise<StaffListRow> {
  const row = await getListRow(ctx.deps.db, ctx.params[0] ?? '');
  if (row === null || row.status === 'deleted') throw new HttpError(404, 'notFound', 'No such user');
  return row;
}

/** Moderators act on players only; admins also on moderators; nobody on themselves or an admin. */
function assertOutranks(actor: SignedIn, row: StaffListRow): void {
  if (row.id === actor.user.id) throw new HttpError(403, 'forbidden', 'Not on your own account');
  const allowed = !isStaffRole(row.role) || (row.role === 'moderator' && actor.user.role === 'admin');
  if (!allowed) throw new HttpError(403, 'forbidden', 'Not allowed on this account');
}

/** GET /admin/users?q= : nickname prefix; admins may also give an exact email. */
export async function listUsers(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'moderate');
  const q = (new URL(ctx.request.url).searchParams.get('q') ?? '').trim().slice(0, SEARCH_MAX);
  const byEmail = q.includes('@');
  if (byEmail && actor.user.role !== 'admin') throw new HttpError(403, 'forbidden', 'Only admins search by email');
  const rows = await searchUsers(ctx.deps.db, byEmail ? { emailHash: await sha256Hex(q.toLowerCase()) } : { prefix: q });
  return json({ users: rows.map(toStaffUser) });
}

/** GET /admin/users/:id */
export async function userDetail(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'moderate');
  const row = await target(ctx);
  const now = ctx.deps.now();
  const admin = actor.user.role === 'admin';
  const full = admin ? await getUser(ctx.deps.db, row.id) : null;
  const ban = await activeBan(ctx.deps.db, row.id, now);
  const detail: StaffUserDetail = {
    ...toStaffUser(row),
    email: full?.email ?? null,
    tokens: admin ? await accountTokens(ctx.deps.db, row.id, now) : null,
    ban,
    bans: (await banHistory(ctx.deps.db, row.id)).map((b) => ({
      reason: b.reason,
      by: b.by,
      createdAt: b.created_at,
      expiresAt: b.expires_at,
      liftedAt: b.lifted_at,
    })),
    scores: (await recentScores(ctx.deps.db, row.id)).map((s) => ({
      id: s.id,
      name: s.name,
      score: s.score,
      level: s.level,
      mode: s.mode,
      hidden: s.hidden,
      createdAt: s.created_at,
    })),
  };
  return json(detail);
}

/** POST /admin/users/:id/ban */
export async function ban(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'moderate');
  const row = await target(ctx);
  assertOutranks(actor, row);
  const body = await parse(ctx.request, banRequestSchema);
  const now = ctx.deps.now();
  if (row.status !== 'active') throw new HttpError(409, 'conflict', 'Only active accounts can be banned');
  const expiresAt = body.days === null ? null : now + body.days * DAY_MS;
  await banUser(ctx.deps.db, row.id, actor.user.id, body.reason, expiresAt, now);
  await audit(ctx.deps.db, actor.user.id, 'ban', row.id, now, { reason: body.reason, days: body.days ?? 0 });
  return userDetail(ctx);
}

/** POST /admin/users/:id/unban */
export async function unban(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'moderate');
  const row = await target(ctx);
  assertOutranks(actor, row);
  if (row.status !== 'banned') throw new HttpError(409, 'conflict', 'This account is not banned');
  const now = ctx.deps.now();
  await liftBan(ctx.deps.db, row.id, now);
  await audit(ctx.deps.db, actor.user.id, 'unban', row.id, now);
  return userDetail(ctx);
}

/** PUT /admin/users/:id/rank: give a rank by hand, or bring the earned one back. */
export async function changeRank(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'moderate');
  const row = await target(ctx);
  assertOutranks(actor, row);
  const { rank } = await parse(ctx.request, rankChangeSchema);
  if (row.status !== 'active') throw new HttpError(409, 'conflict', 'Only active accounts change rank');
  const now = ctx.deps.now();
  await setGivenRank(ctx.deps.db, row.id, rank, now);
  await audit(ctx.deps.db, actor.user.id, 'rank-change', row.id, now, { from: row.given_rank ?? 'automatic', to: rank ?? 'automatic' });
  return userDetail(ctx);
}

/** POST /admin/users/:id/gift: one token, unless the player holds the most already. */
export async function giftToken(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'manageUsers');
  const row = await target(ctx);
  // An admin may give tokens to their own account; every other action there stays refused.
  if (row.id !== actor.user.id) assertOutranks(actor, row);
  const { token } = await parse(ctx.request, tokenGiftSchema);
  if (row.status !== 'active') throw new HttpError(409, 'conflict', 'Only active accounts get tokens');
  const now = ctx.deps.now();
  if (!(await giveToken(ctx.deps.db, row.id, token, now))) throw new HttpError(409, 'conflict', 'The player holds the most of this token');
  await audit(ctx.deps.db, actor.user.id, 'token-gift', row.id, now, { token });
  return userDetail(ctx);
}

/** POST /admin/scores/:id/hide */
export async function hideScore(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'moderate');
  const body = await parse(ctx.request, hideScoreRequestSchema);
  const id = Number(ctx.params[0]);
  if (!(await setScoreHidden(ctx.deps.db, id, body.hidden))) throw new HttpError(404, 'notFound', 'No such score, or hidden by a ban');
  await audit(ctx.deps.db, actor.user.id, body.hidden ? 'score-hidden' : 'score-shown', null, ctx.deps.now(), { score: id });
  return step('signedIn');
}

/** PATCH /admin/users/:id: change the role; the last admin always stays. */
export async function changeRole(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'manageUsers');
  const row = await target(ctx);
  if (row.id === actor.user.id) throw new HttpError(403, 'forbidden', 'Another admin must change your role');
  const body = await parse(ctx.request, roleChangeSchema);
  if (row.status !== 'active') throw new HttpError(409, 'conflict', 'Only active accounts change role');
  if (row.role === 'admin' && body.role !== 'admin' && (await adminCount(ctx.deps.db)) <= 1) {
    throw new HttpError(409, 'conflict', 'The last admin cannot be demoted');
  }
  const now = ctx.deps.now();
  await setRole(ctx.deps.db, row.id, body.role, now);
  if (!isStaffRole(body.role)) await clearMfa(ctx.deps.db, row.id);
  await audit(ctx.deps.db, actor.user.id, 'role-change', row.id, now, { from: row.role, to: body.role });
  return userDetail(ctx);
}

/** DELETE /admin/users/:id: admins are demoted first, so the last admin is never lost. */
export async function deleteUser(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'manageUsers');
  const row = await target(ctx);
  if (row.role === 'admin') throw new HttpError(403, 'forbidden', 'Demote an admin before deleting the account');
  if (row.id === actor.user.id) throw new HttpError(403, 'forbidden', 'Not on your own account');
  const now = ctx.deps.now();
  await anonymiseAccount(ctx.deps, row.id, now);
  await audit(ctx.deps.db, actor.user.id, 'user-delete', row.id, now);
  return step('signedIn');
}

/** POST /admin/users/:id/reset: email the player a password reset link. */
export async function sendReset(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'sendResetToAny');
  const row = await target(ctx);
  const user = await getUser(ctx.deps.db, row.id);
  if (user?.status !== 'active') throw new HttpError(409, 'conflict', 'Only active accounts get a reset link');
  const emailHash = await sha256Hex(user.email);
  await checkEmailSend(ctx.deps.db, emailHash, null, ctx.deps.now());
  await sendLink(ctx, { userId: user.id, to: user.email, emailHash, purpose: 'reset', locale: user.locale ?? 'en' });
  await audit(ctx.deps.db, actor.user.id, 'reset-sent', user.id, ctx.deps.now());
  return step('checkEmail', 202);
}

/** DELETE /admin/users/:id/mfa: a staff member lost their authenticator. */
export async function resetMfa(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'manageUsers');
  const row = await target(ctx);
  if (row.id === actor.user.id) throw new HttpError(403, 'forbidden', 'Another admin must reset your second factor');
  const now = ctx.deps.now();
  await clearMfa(ctx.deps.db, row.id);
  await ctx.deps.db.prepare('UPDATE sessions SET mfa_at = NULL WHERE user_id = ?').bind(row.id).run();
  await audit(ctx.deps.db, actor.user.id, 'mfa-cleared', row.id, now);
  return userDetail(ctx);
}

/** POST /admin/users: invite by email; the invitee gives the consents at setup. */
export async function invite(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'manageUsers');
  const body = await parse(ctx.request, inviteRequestSchema);
  const now = ctx.deps.now();
  const emailHash = await sha256Hex(body.email);
  await checkEmailSend(ctx.deps.db, emailHash, ctx.clientHash, now);
  if ((await findUserByEmailHash(ctx.deps.db, emailHash)) !== null) throw new HttpError(409, 'conflict', 'That address already has an account');
  const id = ctx.deps.uuid();
  await createPendingUser(ctx.deps.db, id, body.email, emailHash, [], now, null);
  await sendLink(ctx, { userId: id, to: body.email, emailHash, purpose: 'setup', locale: body.locale });
  await audit(ctx.deps.db, actor.user.id, 'user-invite', id, now);
  return step('checkEmail', 202);
}

/** GET /admin/audit: the latest staff and security actions. */
export async function auditLog(ctx: AuthContext): Promise<Response> {
  await requireStaff(ctx, 'manageUsers');
  const entries: AuditEntry[] = (await auditEntries(ctx.deps.db)).map((e) => ({
    action: e.action,
    actor: e.actor,
    target: e.target,
    detail: e.detail_json,
    createdAt: e.created_at,
  }));
  return json({ entries });
}
