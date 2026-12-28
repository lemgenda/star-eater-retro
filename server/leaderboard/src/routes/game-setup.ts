/** The ship setup of the game: every player reads it, admins save one from the sandbox and bring an older one back. */
import { currentSetupSchema, gameSetupSchema } from '../../../../shared/game-setup.ts';
import { SavedVersions } from '../accounts/saved-versions.ts';
import type { Deps } from '../env.ts';
import { json } from '../services/http.ts';
import { parse, type AuthContext } from './account-context.ts';
import { listVersions, restoreVersion, saveVersion } from './version-routes.ts';

const setups = new SavedVersions({ table: 'game_setups', column: 'setup_json' }, gameSetupSchema);

/** GET /game-setup */
export async function getSetup(deps: Deps): Promise<Response> {
  return json({ setup: await setups.current(deps.db) }, 200, { 'cache-control': 'no-store' });
}

/** GET /admin/game-setups */
export const listSetups = (ctx: AuthContext): Promise<Response> => listVersions(ctx, setups);

/** POST /admin/game-setups */
export const postSetup = (ctx: AuthContext): Promise<Response> =>
  saveVersion(ctx, setups, 'setup-saved', async () => (await parse(ctx.request, currentSetupSchema)).setup);

/** POST /admin/game-setups/:id/restore */
export const postRestore = (ctx: AuthContext): Promise<Response> => restoreVersion(ctx, setups, 'setup-restored');
