import { beforeEach, describe, expect, it } from 'vitest';
import { auditListSchema, mfaEnrolSchema } from '../../../shared/accounts-contract.ts';
import { currentDifficultySchema, DIFFICULTY_LIMITS, type DifficultySettings } from '../../../shared/difficulty-settings.ts';
import { versionListSchema, type SavedVersion } from '../../../shared/version-list.ts';
import { difficultySettings } from '../../../tests/helpers/difficulty-settings.ts';
import { fromBase32, stepAt, totpCode } from '../src/accounts/totp.ts';
import { purgeDeletedAccounts } from '../src/accounts/account-deletion.ts';
import { harness, PASSWORD, type Harness } from './helpers/account-harness.ts';

let h: Harness;

async function signUpAs(role: 'moderator' | 'admin', nickname: string): Promise<void> {
  h.cookie = '';
  await h.signUp(`${nickname}@example.com`.toLowerCase(), nickname);
  h.db.raw.run('UPDATE users SET role = ? WHERE nickname = ?', [role, nickname]);
  const { secret } = mfaEnrolSchema.parse(await (await h.call('POST', '/me/mfa/enrol', { password: PASSWORD })).json());
  await h.call('POST', '/me/mfa/confirm', { code: await totpCode(fromBase32(secret), stepAt(h.deps.clock)) });
}

const inUse = async (): Promise<DifficultySettings | null> => currentDifficultySchema.parse(await (await h.call('GET', '/difficulty')).json()).settings;
const save = (settings: unknown): Promise<Response> => h.call('POST', '/admin/difficulty', { settings });
const versions = async (res: Response): Promise<SavedVersion[]> => versionListSchema.parse(await res.json()).versions;

/** Every weight of a group at 0, whichever weights the group has. */
const noWeight = (group: string) => Object.fromEntries(
  Object.keys(DIFFICULTY_LIMITS).filter((key) => key.startsWith(group)).map((key) => [key, 0]),
);

describe('the published difficulty of Survival', () => {
  beforeEach(async () => {
    h = await harness();
    await signUpAs('admin', 'Boss');
  });

  it('reaches everyone, comes back from the log and is audited', async () => {
    expect(await inUse()).toBeNull();
    const [first] = await versions(await save(difficultySettings({ 'budget.perScore': 40 })));
    await save(null);
    expect(await inUse()).toBeNull();
    const list = await versions(await h.call('POST', `/admin/difficulty/${String(first?.id)}/restore`));
    expect(list.map((v) => [v.by, v.original, v.restoredFrom])).toEqual([['Boss', false, first?.id], ['Boss', true, null], ['Boss', false, null]]);
    const { entries } = auditListSchema.parse(await (await h.call('GET', '/admin/audit')).json());
    expect(entries.map((e) => e.action).slice(0, 3)).toEqual(['difficulty-restored', 'difficulty-saved', 'difficulty-saved']);
    h.cookie = '';
    expect((await inUse())?.numbers['budget.perScore']).toBe(40);
  });

  it('is refused with a number outside its limits, a pair backwards, or no weight at all', async () => {
    const { min, max } = DIFFICULTY_LIMITS['points.perThreat'];
    for (const wrong of [
      { 'points.perThreat': max + 1 },
      { 'points.perThreat': min - 1 },
      { 'bosses.choices': 1.5 },
      { 'reinforcements.extra.0': 0.5, 'reinforcements.extra.1': 0.2 },
      noWeight('pilot.weights.'),
      noWeight('threat.weights.'),
    ]) expect((await save(difficultySettings(wrong))).status).toBe(400);
    const strange = difficultySettings();
    expect((await save({ ...strange, numbers: { ...strange.numbers, active: 1 } })).status).toBe(400);
    expect(await inUse()).toBeNull();
  });

  it('is for admins only', async () => {
    await signUpAs('moderator', 'Moddy');
    expect((await save(difficultySettings())).status).toBe(403);
    expect((await h.call('GET', '/admin/difficulty')).status).toBe(403);
    expect((await h.call('POST', '/admin/difficulty/1/restore')).status).toBe(403);
    h.cookie = '';
    expect((await save(difficultySettings())).status).toBe(401);
  });

  it('outlives the account of the admin who published it', async () => {
    await save(difficultySettings());
    h.db.raw.run("UPDATE users SET status = 'deleted', updated_at = 0 WHERE nickname = 'Boss'");
    for (const table of ['profiles', 'sessions', 'staff_mfa', 'mfa_recovery']) h.db.raw.run(`DELETE FROM ${table}`);
    await purgeDeletedAccounts(h.db, h.deps.clock);
    expect(h.db.raw.exec('SELECT created_by FROM difficulty_presets')[0]?.values).toEqual([[null]]);
    expect(await inUse()).not.toBeNull();
  });
});
