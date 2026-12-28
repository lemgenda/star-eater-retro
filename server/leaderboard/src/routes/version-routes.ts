/**
 * The admin's side of what is published for every player: the log, a new
 * version, and an older one back. Each needs the second factor, and each
 * change is audited.
 */
import { audit, type AuditAction } from '../accounts/audit.ts';
import type { SavedVersions } from '../accounts/saved-versions.ts';
import { HttpError, json } from '../services/http.ts';
import type { AuthContext } from './account-context.ts';
import { requireStaff } from './staff-guard.ts';

const listed = async <T>(ctx: AuthContext, store: SavedVersions<T>): Promise<Response> => json({ versions: await store.list(ctx.deps.db) });

export async function listVersions<T>(ctx: AuthContext, store: SavedVersions<T>): Promise<Response> {
  await requireStaff(ctx, 'devTools');
  return listed(ctx, store);
}

/** `read` takes the value from the request, once the admin is known. */
export async function saveVersion<T>(ctx: AuthContext, store: SavedVersions<T>, action: AuditAction, read: () => Promise<T | null>): Promise<Response> {
  const actor = await requireStaff(ctx, 'devTools');
  const value = await read();
  const now = ctx.deps.now();
  await store.save(ctx.deps.db, value, actor.user.id, now);
  await audit(ctx.deps.db, actor.user.id, action, null, now, { original: value === null });
  return listed(ctx, store);
}

export async function restoreVersion<T>(ctx: AuthContext, store: SavedVersions<T>, action: AuditAction): Promise<Response> {
  const actor = await requireStaff(ctx, 'devTools');
  const id = Number(ctx.params[0]);
  const now = ctx.deps.now();
  const result = await store.restore(ctx.deps.db, id, actor.user.id, now);
  if (result === 'missing') throw new HttpError(404, 'notFound', 'No such version');
  if (result === 'outdated') throw new HttpError(409, 'conflict', 'This version no longer fits the game');
  await audit(ctx.deps.db, actor.user.id, action, null, now, { version: id });
  return listed(ctx, store);
}
