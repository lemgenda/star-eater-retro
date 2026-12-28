import { beforeEach, describe, expect, it } from 'vitest';
import { auditListSchema, mfaEnrolSchema } from '../../../shared/accounts-contract.ts';
import { currentSetupSchema, type GameSetup } from '../../../shared/game-setup.ts';
import { versionListSchema, type SavedVersion } from '../../../shared/version-list.ts';
import { purgeDeletedAccounts } from '../src/accounts/account-deletion.ts';
import { fromBase32, stepAt, totpCode } from '../src/accounts/totp.ts';
import { gameSetup } from '../../../tests/helpers/game-setup.ts';
import { harness, PASSWORD, type Harness } from './helpers/account-harness.ts';

let h: Harness;

async function signUpAs(role: 'player' | 'moderator' | 'admin', nickname: string): Promise<void> {
  h.cookie = '';
  await h.signUp(`${nickname}@example.com`.toLowerCase(), nickname);
  if (role === 'player') return;
  h.db.raw.run('UPDATE users SET role = ? WHERE nickname = ?', [role, nickname]);
  const { secret } = mfaEnrolSchema.parse(await (await h.call('POST', '/me/mfa/enrol', { password: PASSWORD })).json());
  await h.call('POST', '/me/mfa/confirm', { code: await totpCode(fromBase32(secret), stepAt(h.deps.clock)) });
}

const inUse = async (): Promise<GameSetup | null> => currentSetupSchema.parse(await (await h.call('GET', '/game-setup')).json()).setup;
const save = (setup: unknown): Promise<Response> => h.call('POST', '/admin/game-setups', { setup });
const versions = async (res: Response): Promise<SavedVersion[]> => versionListSchema.parse(await res.json()).versions;

describe('the ship setup of the game', () => {
  beforeEach(async () => {
    h = await harness();
    await signUpAs('admin', 'Boss');
  });

  it('is the one in the files until an admin saves one, for everyone', async () => {
    expect(await inUse()).toBeNull();
    const setup = gameSetup({ maxSpeed: 420 });
    expect((await versions(await save(setup)))[0]).toMatchObject({ by: 'Boss', original: false, restoredFrom: null });
    h.cookie = '';
    expect(await inUse()).toEqual(setup);
  });

  it('comes back from the log, also to the files, and every change is audited', async () => {
    const [first] = await versions(await save(gameSetup({ maxSpeed: 420 })));
    await save(gameSetup({ maxSpeed: 500 }));
    await save(null);
    expect(await inUse()).toBeNull();
    const list = await versions(await h.call('POST', `/admin/game-setups/${String(first?.id)}/restore`));
    expect(list.map((v) => [v.original, v.restoredFrom])).toEqual([[false, first?.id], [true, null], [false, null], [false, null]]);
    expect((await inUse())?.flight.maxSpeed).toBe(420);
    const { entries } = auditListSchema.parse(await (await h.call('GET', '/admin/audit')).json());
    expect(entries.map((e) => e.action).slice(0, 4)).toEqual(['setup-restored', 'setup-saved', 'setup-saved', 'setup-saved']);
    expect((await h.call('POST', '/admin/game-setups/99/restore')).status).toBe(404);
  });

  it('is refused outside the limits or with a picture the game does not have', async () => {
    expect((await save(gameSetup({ maxSpeed: 5000 }))).status).toBe(400);
    const strange = gameSetup();
    strange.appearance.futuristic.sheets.comet = 'player/mine_topdown.webp';
    expect((await save(strange)).status).toBe(400);
    expect((await save({ version: 1 })).status).toBe(400);
    expect(await inUse()).toBeNull();
  });

  it('is for admins with their second factor only', async () => {
    await signUpAs('player', 'Player');
    expect((await save(gameSetup())).status).toBe(403);
    await signUpAs('moderator', 'Moddy');
    expect((await save(gameSetup())).status).toBe(403);
    expect((await h.call('GET', '/admin/game-setups')).status).toBe(403);
    expect((await h.call('POST', '/admin/game-setups/1/restore')).status).toBe(403);
    h.cookie = '';
    expect((await save(gameSetup())).status).toBe(401);
    await h.call('POST', '/auth/login', { email: 'boss@example.com', password: PASSWORD });
    expect((await save(gameSetup())).status).toBe(401);
  });

  it('falls back to the files when a saved one no longer fits the game, and does not bring it back', async () => {
    h.db.raw.run(`INSERT INTO game_setups (setup_json, created_at) VALUES ('{"version":0}', 1)`);
    expect(await inUse()).toBeNull();
    expect((await h.call('POST', '/admin/game-setups/1/restore')).status).toBe(409);
  });

  it('outlives the account of the admin who saved it', async () => {
    await save(gameSetup());
    h.db.raw.run("UPDATE users SET status = 'deleted', updated_at = 0 WHERE nickname = 'Boss'");
    h.db.raw.run('DELETE FROM profiles');
    h.db.raw.run('DELETE FROM sessions');
    h.db.raw.run('DELETE FROM staff_mfa');
    h.db.raw.run('DELETE FROM mfa_recovery');
    await purgeDeletedAccounts(h.db, h.deps.clock);
    expect(h.db.raw.exec('SELECT created_by FROM game_setups')[0]?.values).toEqual([[null]]);
    expect(await inUse()).not.toBeNull();
  });
});
