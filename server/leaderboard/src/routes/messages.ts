/** Player inbox and admin announcement/direct-message routes. */
import * as z from 'zod';
import { createMessageSchema } from '../../../../shared/messages-contract.ts';
import { ELITE_BADGE, pilotRank, type GivenRank } from '../../../../shared/pilot-rank.ts';
import { audit } from '../accounts/audit.ts';
import { loadProgress } from '../accounts/cloud-progress.ts';
import { archiveMessage, createMessage, deleteInboxMessage, listInbox, listStaffMessages, markMessageRead, recipientExists } from '../accounts/messages.ts';
import type { UserRow } from '../accounts/users.ts';
import type { SqlDatabase } from '../env.ts';
import { HttpError, json } from '../services/http.ts';
import { parse, requireRight, type AuthContext } from './account-context.ts';
import { requireStaff } from './staff-guard.ts';

async function ownRank(db: SqlDatabase, user: UserRow, now: number): Promise<GivenRank> {
  const row = await db.prepare('SELECT created_at FROM users WHERE id = ?').bind(user.id).first();
  const joinedAt = row === null ? null : z.object({ created_at: z.number().int() }).parse(row).created_at;
  const badges = (await loadProgress(db, user.id)).hangar.badges;
  const rank = pilotRank(
    {
      registered: true,
      campaignCompleted: user.endless_unlocked === 1,
      fullyUpgraded: badges.includes(ELITE_BADGE),
      joinedAt,
      given: user.given_rank,
    },
    now,
  );
  return rank === 'rookie' ? 'pilot' : rank;
}

/** GET /me/messages */
export async function getInbox(ctx: AuthContext): Promise<Response> {
  const { user } = await requireRight(ctx, 'profile');
  const now = ctx.deps.now();
  return json(await listInbox(ctx.deps.db, user.id, user.role, await ownRank(ctx.deps.db, user, now), now));
}

/** POST /me/messages/:id/read */
export async function readMessage(ctx: AuthContext): Promise<Response> {
  const { user } = await requireRight(ctx, 'profile');
  const id = ctx.params[0] ?? '';
  const now = ctx.deps.now();
  if (!(await markMessageRead(ctx.deps.db, id, user.id, user.role, await ownRank(ctx.deps.db, user, now), now))) {
    throw new HttpError(404, 'notFound', 'No such message');
  }
  return json({ ok: true });
}

/** DELETE /me/messages/:id */
export async function removeInboxMessage(ctx: AuthContext): Promise<Response> {
  const { user } = await requireRight(ctx, 'profile');
  const id = ctx.params[0] ?? '';
  const now = ctx.deps.now();
  if (!(await deleteInboxMessage(ctx.deps.db, id, user.id, user.role, await ownRank(ctx.deps.db, user, now), now))) {
    throw new HttpError(404, 'notFound', 'No such message');
  }
  return json({ ok: true });
}

/** GET /admin/messages */
export async function getStaffMessages(ctx: AuthContext): Promise<Response> {
  await requireStaff(ctx, 'manageUsers');
  return json(await listStaffMessages(ctx.deps.db));
}

/** POST /admin/messages */
export async function postMessage(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'manageUsers');
  const input = await parse(ctx.request, createMessageSchema);
  if (input.kind === 'direct' && !(await recipientExists(ctx.deps.db, input.recipientId))) {
    throw new HttpError(404, 'notFound', 'No such player');
  }
  const id = ctx.deps.uuid();
  const now = ctx.deps.now();
  await createMessage(ctx.deps.db, id, actor.user.id, input, now);
  if (input.kind === 'announcement') {
    await audit(ctx.deps.db, actor.user.id, 'announcement-created', id, now, {
      pinned: input.pinned,
      roles: input.targetRoles === null || input.targetRoles.length === 0 ? 'all' : input.targetRoles.join(','),
      ranks: input.targetRanks === null || input.targetRanks.length === 0 ? 'all' : input.targetRanks.join(','),
      match: input.targetMatch,
      ...(input.publishAt === null ? {} : { publishAt: input.publishAt }),
    });
  } else {
    await audit(ctx.deps.db, actor.user.id, 'message-sent', input.recipientId, now, { messageId: id });
  }
  return json({ id }, 201);
}

/** POST /admin/messages/:id/archive */
export async function postArchiveMessage(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'manageUsers');
  const id = ctx.params[0] ?? '';
  if (!(await archiveMessage(ctx.deps.db, id))) throw new HttpError(404, 'notFound', 'No such active message');
  await audit(ctx.deps.db, actor.user.id, 'message-archived', id, ctx.deps.now());
  return json({ ok: true });
}
