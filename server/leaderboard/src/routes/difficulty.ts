/** The difficulty of Survival: every player reads it, admins publish one from the sandbox and bring an older one back. */
import { currentDifficultySchema, difficultySettingsSchema } from '../../../../shared/difficulty-settings.ts';
import { SavedVersions } from '../accounts/saved-versions.ts';
import type { Deps } from '../env.ts';
import { json } from '../services/http.ts';
import { parse, type AuthContext } from './account-context.ts';
import { listVersions, restoreVersion, saveVersion } from './version-routes.ts';

const presets = new SavedVersions({ table: 'difficulty_presets', column: 'settings_json' }, difficultySettingsSchema);

/** GET /difficulty */
export async function getDifficulty(deps: Deps): Promise<Response> {
  return json({ settings: await presets.current(deps.db) }, 200, { 'cache-control': 'no-store' });
}

/** GET /admin/difficulty */
export const listDifficulty = (ctx: AuthContext): Promise<Response> => listVersions(ctx, presets);

/** POST /admin/difficulty */
export const postDifficulty = (ctx: AuthContext): Promise<Response> =>
  saveVersion(ctx, presets, 'difficulty-saved', async () => (await parse(ctx.request, currentDifficultySchema)).settings);

/** POST /admin/difficulty/:id/restore */
export const postRestore = (ctx: AuthContext): Promise<Response> => restoreVersion(ctx, presets, 'difficulty-restored');
