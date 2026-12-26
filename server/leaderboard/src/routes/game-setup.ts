/**
 * The ship setup of the game: every player reads it, admins save one from the
 * sandbox and bring an older one back. Changes need the second factor and are
 * audited.
 */
import { currentSetupSchema } from '../../../../shared/game-setup.ts';
import { audit } from '../accounts/audit.ts';
import { currentSetup, restoreSetup, saveSetup, setupVersions } from '../accounts/game-setups.ts';
import type { Deps } from '../env.ts';
import { HttpError, json } from '../services/http.ts';
import { parse, type AuthContext } from './account-context.ts';
import { requireStaff } from './staff-guard.ts';

/** GET /game-setup */
export async function getSetup(deps: Deps): Promise<Response> {
  return json({ setup: await currentSetup(deps.db) }, 200, { 'cache-control': 'no-store' });
}

const listed = async (ctx: AuthContext): Promise<Response> => json({ versions: await setupVersions(ctx.deps.db) });

/** GET /admin/game-setups */
export async function listSetups(ctx: AuthContext): Promise<Response> {
  await requireStaff(ctx, 'devTools');
  return listed(ctx);
}

/** POST /admin/game-setups */
export async function postSetup(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'devTools');
  const { setup } = await parse(ctx.request, currentSetupSchema);
  const now = ctx.deps.now();
  await saveSetup(ctx.deps.db, setup, actor.user.id, now);
  await audit(ctx.deps.db, actor.user.id, 'setup-saved', null, now, { original: setup === null });
  return listed(ctx);
}

/** POST /admin/game-setups/:id/restore */
export async function postRestore(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'devTools');
  const id = Number(ctx.params[0]);
  const now = ctx.deps.now();
  const result = await restoreSetup(ctx.deps.db, id, actor.user.id, now);
  if (result === 'missing') throw new HttpError(404, 'notFound', 'No such version');
  if (result === 'outdated') throw new HttpError(409, 'conflict', 'This version no longer fits the game');
  await audit(ctx.deps.db, actor.user.id, 'setup-restored', null, now, { version: id });
  return listed(ctx);
}
