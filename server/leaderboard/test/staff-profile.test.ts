import { beforeEach, describe, expect, it } from 'vitest';
import { auditListSchema, mfaEnrolSchema, publicProfileSchema, staffProfileSchema } from '../../../shared/accounts-contract.ts';
import { fromBase32, stepAt, totpCode } from '../src/accounts/totp.ts';
import { harness, PASSWORD, type Harness } from './helpers/account-harness.ts';

const PICTURE = '11111111-1111-4111-8111-111111111111';
const OTHER_PICTURE = '22222222-2222-4222-8222-222222222222';

let h: Harness;
let player = '';

const sql = (query: string): void => {
  h.db.raw.run(query);
};
const idOf = (nickname: string): string => String(h.db.raw.exec(`SELECT id FROM users WHERE nickname = '${nickname}'`)[0]?.values[0]?.[0]);

/** A staff account whose session passed the second factor. */
async function staff(role: 'moderator' | 'admin'): Promise<void> {
  h.cookie = '';
  await h.signUp(`${role}@example.com`, role === 'admin' ? 'Boss' : 'Moddy');
  sql(`UPDATE users SET role = '${role}' WHERE id = '${idOf(role === 'admin' ? 'Boss' : 'Moddy')}'`);
  const { secret } = mfaEnrolSchema.parse(await (await h.call('POST', '/me/mfa/enrol', { password: PASSWORD })).json());
  await h.call('POST', '/me/mfa/confirm', { code: await totpCode(fromBase32(secret), stepAt(h.deps.clock)) });
}

beforeEach(async () => {
  h = await harness();
  Object.assign(h.deps, { studio: { read: (_user: string, id: string) => Promise.resolve(Uint8Array.of(id === PICTURE ? 7 : 9).buffer) } });
  await h.signUp('player@example.com', 'Player');
  player = idOf('Player');
  sql(`UPDATE profiles SET public = 0, country = 'HR' WHERE user_id = '${player}'`);
  sql(`INSERT INTO stats (user_id, key, value) VALUES ('${player}', 'kills.total', 12)`);
});

describe('the profile of a player in Staff tools', () => {
  it('shows an admin the whole of a private profile and logs the look', async () => {
    await staff('admin');
    const res = await h.call('GET', `/admin/users/${player}/profile`);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const profile = staffProfileSchema.parse(await res.json());
    expect(profile).toMatchObject({ nickname: 'Player', public: false, country: 'HR', stats: { kills: 12 }, mine: { stats: { 'kills.total': 12 } }, pictures: {} });
    const { entries } = auditListSchema.parse(await (await h.call('GET', '/admin/audit')).json());
    expect(entries[0]).toMatchObject({ actor: 'Boss', action: 'profile-view', target: 'Player' });
    // What other players see stays as the player chose.
    expect(publicProfileSchema.parse(await (await h.call('GET', '/profiles/Player')).json())).toMatchObject({ public: false, country: null, stats: null });
  });

  it('is closed to moderators and players', async () => {
    expect((await h.call('GET', `/admin/users/${player}/profile`)).status).toBe(403);
    await staff('moderator');
    expect((await h.call('GET', `/admin/users/${player}/profile`)).status).toBe(403);
    expect((await h.call('GET', `/admin/users/${player}/pictures/${PICTURE}`)).status).toBe(403);
    expect((await h.call('GET', '/profiles/Player')).status).toBe(200);
  });

  it('gives an admin only pictures of that player', async () => {
    sql(`INSERT INTO pilots (user_id, pilot_id, words) VALUES ('${player}', 'p', 'w')`);
    sql(`INSERT INTO pilot_pictures (user_id, pilot_id, style, picture_id, created_at) VALUES ('${player}', 'p', 'modern', '${PICTURE}', 0)`);
    await staff('admin');
    expect(staffProfileSchema.parse(await (await h.call('GET', `/admin/users/${player}/profile`)).json()).pictures).toEqual({ modern: PICTURE });
    const res = await h.call('GET', `/admin/users/${player}/pictures/${PICTURE}`);
    expect([...new Uint8Array(await res.arrayBuffer())]).toEqual([7]);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect((await h.call('GET', `/admin/users/${player}/pictures/${OTHER_PICTURE}`)).status).toBe(404);
    expect((await h.call('GET', `/admin/users/${OTHER_PICTURE}/profile`)).status).toBe(404);
  });
});
