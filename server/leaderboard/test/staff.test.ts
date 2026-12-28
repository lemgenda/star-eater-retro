import { beforeEach, describe, expect, it } from 'vitest';
import {
  auditListSchema,
  meSchema,
  mfaEnrolSchema,
  mfaStatusSchema,
  recoveryCodesSchema,
  staffUserDetailSchema,
  staffUserListSchema,
} from '../../../shared/accounts-contract.ts';
import { errorResponseSchema } from '../../../shared/leaderboard-contract.ts';
import { fromBase32, stepAt, totpCode } from '../src/accounts/totp.ts';
import { cleanup } from '../src/services/cleanup.ts';
import { harness, PASSWORD, WRONG_PASSWORD, type Harness } from './helpers/account-harness.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

let h: Harness;
let adminCookie = '';

const errorOf = async (res: Response): Promise<string> => errorResponseSchema.parse(await res.json()).error;
const sql = (query: string): void => {
  h.db.raw.run(query);
};
const one = (query: string): unknown => h.db.raw.exec(query)[0]?.values[0]?.[0];
const idOf = (nickname: string): string => String(one(`SELECT id FROM users WHERE nickname = '${nickname}'`));

/** Enrol the signed-in staff member and verify this session; returns the secret. */
async function enrolStaff(): Promise<{ secret: string; recoveryCodes: string[] }> {
  const enrol = mfaEnrolSchema.parse(await (await h.call('POST', '/me/mfa/enrol', { password: PASSWORD })).json());
  expect(enrol.uri).toContain('otpauth://totp/');
  const code = await totpCode(fromBase32(enrol.secret), stepAt(h.deps.clock));
  const res = await h.call('POST', '/me/mfa/confirm', { code });
  expect(res.status).toBe(200);
  return { secret: enrol.secret, recoveryCodes: recoveryCodesSchema.parse(await res.json()).recoveryCodes };
}

beforeEach(async () => {
  h = await harness();
  await h.signUp('player@example.com', 'Player');
  h.cookie = '';
  await h.signUp('mod@example.com', 'Moddy');
  h.cookie = '';
  await h.signUp('admin@example.com', 'Boss');
  sql(`UPDATE users SET role = 'admin' WHERE nickname = 'Boss'`);
  sql(`UPDATE users SET role = 'moderator' WHERE nickname = 'Moddy'`);
  await enrolStaff();
  adminCookie = h.cookie;
});

describe('second factor', () => {
  it('blocks staff routes until the session passes the second factor', async () => {
    h.cookie = '';
    await h.call('POST', '/auth/login', { email: 'admin@example.com', password: PASSWORD });
    expect(await errorOf(await h.call('GET', '/admin/users'))).toBe('mfaRequired');
    expect(mfaStatusSchema.parse(await (await h.call('GET', '/me/mfa')).json())).toEqual({ state: 'enrolled', verified: false });
    expect((await h.call('POST', '/me/mfa/verify', { code: '000000' })).status).toBe(401);
  });

  it('accepts a recovery code once and refuses a replayed code', async () => {
    h.cookie = '';
    await h.call('POST', '/auth/login', { email: 'mod@example.com', password: PASSWORD });
    const { secret, recoveryCodes } = await enrolStaff();
    const code = await totpCode(fromBase32(secret), stepAt(h.deps.clock));
    expect((await h.call('POST', '/me/mfa/verify', { code })).status).toBe(401);
    h.cookie = '';
    await h.call('POST', '/auth/login', { email: 'mod@example.com', password: PASSWORD });
    const recovery = recoveryCodes[0] ?? '';
    expect((await h.call('POST', '/me/mfa/verify', { recoveryCode: recovery })).status).toBe(200);
    expect((await h.call('GET', '/admin/users')).status).toBe(200);
    h.cookie = '';
    await h.call('POST', '/auth/login', { email: 'mod@example.com', password: PASSWORD });
    expect((await h.call('POST', '/me/mfa/verify', { recoveryCode: recovery })).status).toBe(401);
  });

  it('is only for staff', async () => {
    h.cookie = '';
    await h.call('POST', '/auth/login', { email: 'player@example.com', password: PASSWORD });
    expect((await h.call('GET', '/me/mfa')).status).toBe(403);
    expect(await errorOf(await h.call('GET', '/admin/users'))).toBe('forbidden');
  });
});

describe('moderation', () => {
  it('finds users by nickname prefix and email for admins', async () => {
    const list = staffUserListSchema.parse(await (await h.call('GET', '/admin/users?q=pla')).json());
    expect(list.users.map((u) => u.nickname)).toEqual(['Player']);
    const byEmail = staffUserListSchema.parse(await (await h.call('GET', '/admin/users?q=mod%40example.com')).json());
    expect(byEmail.users[0]?.role).toBe('moderator');
  });

  it('bans with a reason, hides scores, blocks sign-in and lifts on expiry', async () => {
    const id = idOf('Player');
    sql(`INSERT INTO runs (id, seed, mode, ip_hash, issued_at, status, user_id) VALUES ('run-1', 1, 'campaign', 'x', 0, 'submitted', '${id}')`);
    sql(`INSERT INTO scores (run_id, name, score, level, mode, bosses, duration_s, created_at, user_id) VALUES ('run-1', 'Player', 500, 3, 'campaign', 0, 60, 0, '${id}')`);
    const res = await h.call('POST', `/admin/users/${id}/ban`, { reason: 'Cheating on the board', days: 7 });
    const detail = staffUserDetailSchema.parse(await res.json());
    expect(detail).toMatchObject({ status: 'banned', ban: { reason: 'Cheating on the board' } });
    expect(detail.scores[0]?.hidden).toBe(2);
    h.cookie = '';
    const blocked = await h.call('POST', '/auth/login', { email: 'player@example.com', password: PASSWORD });
    expect(blocked.status).toBe(403);
    expect(errorResponseSchema.parse(await blocked.json())).toMatchObject({ error: 'banned', reason: 'Cheating on the board', retryAfter: 7 * 24 * 3600 });
    const wrong = await h.call('POST', '/auth/login', { email: 'player@example.com', password: WRONG_PASSWORD });
    expect(await errorOf(wrong)).toBe('unauthorized');
    await cleanup(h.db, h.deps.clock + 8 * DAY_MS);
    expect(one(`SELECT status FROM users WHERE id = '${id}'`)).toBe('active');
    expect(one('SELECT hidden FROM scores')).toBe(0);
  });

  it('lets moderators act on players only', async () => {
    h.cookie = '';
    await h.call('POST', '/auth/login', { email: 'mod@example.com', password: PASSWORD });
    await enrolStaff();
    expect((await h.call('POST', `/admin/users/${idOf('Boss')}/ban`, { reason: 'No reason at all', days: null })).status).toBe(403);
    expect((await h.call('POST', `/admin/users/${idOf('Player')}/ban`, { reason: 'Rude nickname', days: null })).status).toBe(200);
    expect((await h.call('POST', `/admin/users/${idOf('Player')}/unban`)).status).toBe(200);
    expect((await h.call('PATCH', `/admin/users/${idOf('Player')}`, { role: 'moderator' })).status).toBe(403);
  });
});

describe('ranks given by hand', () => {
  const setRank = (nickname: string, rank: unknown): Promise<Response> => h.call('PUT', `/admin/users/${idOf(nickname)}/rank`, { rank });
  const playerMe = async (): Promise<unknown> => {
    h.cookie = '';
    await h.call('POST', '/auth/login', { email: 'player@example.com', password: PASSWORD });
    return (await h.call('GET', '/me')).json();
  };

  it('unlock what the rank gives, and the earned rank comes back', async () => {
    expect(staffUserDetailSchema.parse(await (await setRank('Player', 'elite')).json())).toMatchObject({ tier: 'ace', givenRank: 'elite' });
    const raised = meSchema.parse(await playerMe());
    expect(raised).toMatchObject({ tier: 'ace', givenRank: 'elite' });
    expect(raised.rights).toContain('styleFuturistic');
    expect((await h.call('PATCH', '/me/profile', { visualStyle: 'futuristic' })).status).toBe(200);
    // The earned progress is untouched, so nothing has to be undone.
    expect(one("SELECT endless_unlocked FROM users WHERE nickname = 'Player'")).toBe(0);

    h.cookie = adminCookie;
    expect((await setRank('Player', null)).status).toBe(200);
    const { entries } = auditListSchema.parse(await (await h.call('GET', '/admin/audit')).json());
    expect(entries.filter((e) => e.action === 'rank-change').map((e) => e.detail)).toEqual([
      '{"from":"elite","to":"automatic"}',
      '{"from":"automatic","to":"elite"}',
    ]);
    expect(await playerMe()).toMatchObject({ tier: 'pilot', givenRank: null });
    expect((await h.call('PATCH', '/me/profile', { visualStyle: 'futuristic' })).status).toBe(403);
  });

  it('hold an earned rank down while they are set', async () => {
    sql(`UPDATE users SET endless_unlocked = 1 WHERE nickname = 'Player'`);
    await setRank('Player', 'pilot');
    expect(await playerMe()).toMatchObject({ tier: 'pilot', givenRank: 'pilot' });
    expect(one("SELECT endless_unlocked FROM users WHERE nickname = 'Player'")).toBe(1);
  });

  it('follow the limits of a ban', async () => {
    expect((await setRank('Player', 'rookie')).status).toBe(400);
    expect((await setRank('Boss', 'ace')).status).toBe(403);
    h.cookie = '';
    await h.call('POST', '/auth/login', { email: 'mod@example.com', password: PASSWORD });
    await enrolStaff();
    expect((await setRank('Player', 'ace')).status).toBe(200);
    expect((await setRank('Moddy', 'ace')).status).toBe(403);
    expect((await setRank('Boss', 'ace')).status).toBe(403);
    sql(`UPDATE users SET status = 'banned' WHERE nickname = 'Player'`);
    expect((await setRank('Player', null)).status).toBe(409);
    sql(`UPDATE users SET status = 'active' WHERE nickname = 'Player'`);
    await playerMe();
    expect((await setRank('Player', 'veteran')).status).toBe(403);
  });
});

describe('tokens as gifts', () => {
  const gift = (nickname: string, token: unknown): Promise<Response> => h.call('POST', `/admin/users/${idOf(nickname)}/gift`, { token });
  const tokensOf = async (res: Response): Promise<unknown> => staffUserDetailSchema.parse(await res.json()).tokens;

  it('add one of any kind, up to the most a player can hold, and go into the log', async () => {
    sql(`UPDATE profiles SET save_tokens = 4, load_tokens = 0, pilot_tokens = 0 WHERE user_id = '${idOf('Player')}'`);
    sql(`UPDATE users SET nickname_changed_at = ${String(h.deps.clock)} WHERE nickname = 'Player'`);
    expect(await tokensOf(await gift('Player', 'save'))).toEqual({ save: 5, load: 0, nickname: 0, pilot: 0 });
    expect(await tokensOf(await gift('Player', 'load'))).toEqual({ save: 5, load: 1, nickname: 0, pilot: 0 });
    expect(await tokensOf(await gift('Player', 'nickname'))).toEqual({ save: 5, load: 1, nickname: 1, pilot: 0 });
    expect(await tokensOf(await gift('Player', 'pilot'))).toEqual({ save: 5, load: 1, nickname: 1, pilot: 1 });
    for (const token of ['save', 'nickname', 'pilot']) {
      const refused = await gift('Player', token);
      expect(refused.status, token).toBe(409);
      expect(await errorOf(refused)).toBe('conflict');
    }
    expect(await tokensOf(await h.call('GET', `/admin/users/${idOf('Player')}`))).toEqual({ save: 5, load: 1, nickname: 1, pilot: 1 });
    const { entries } = auditListSchema.parse(await (await h.call('GET', '/admin/audit')).json());
    // Only what was given is in the log.
    expect(entries.filter((e) => e.action === 'token-gift').map((e) => [e.actor, e.target, e.detail])).toEqual(
      ['pilot', 'nickname', 'load', 'save'].map((token) => ['Boss', 'Player', `{"token":"${token}"}`]),
    );
  });

  it('come from admins with their second factor only, and to no other admin', async () => {
    expect((await gift('Player', 'gold')).status).toBe(400);
    // Their own account takes a gift, and nothing else of the staff tools.
    expect((await gift('Boss', 'save')).status).toBe(200);
    expect((await h.call('PUT', `/admin/users/${idOf('Boss')}/rank`, { rank: 'pilot' })).status).toBe(403);
    sql(`UPDATE users SET role = 'admin' WHERE nickname = 'Player'`);
    expect((await gift('Player', 'save')).status).toBe(403);
    sql(`UPDATE users SET role = 'player' WHERE nickname = 'Player'`);
    expect((await gift('Moddy', 'save')).status).toBe(200);
    sql(`UPDATE users SET status = 'banned' WHERE nickname = 'Player'`);
    expect((await gift('Player', 'save')).status).toBe(409);
    sql(`UPDATE users SET status = 'active' WHERE nickname = 'Player'`);
    h.cookie = '';
    await h.call('POST', '/auth/login', { email: 'admin@example.com', password: PASSWORD });
    expect(await errorOf(await gift('Player', 'save'))).toBe('mfaRequired');
    h.cookie = '';
    await h.call('POST', '/auth/login', { email: 'mod@example.com', password: PASSWORD });
    await enrolStaff();
    expect((await gift('Player', 'save')).status).toBe(403);
    expect(await tokensOf(await h.call('GET', `/admin/users/${idOf('Player')}`))).toBeNull();
    h.cookie = '';
    await h.call('POST', '/auth/login', { email: 'player@example.com', password: PASSWORD });
    expect((await gift('Player', 'save')).status).toBe(403);
  });
});

describe('administration', () => {
  it('changes roles, ends the target sessions and never demotes oneself', async () => {
    const player = idOf('Player');
    const res = await h.call('PATCH', `/admin/users/${player}`, { role: 'moderator' });
    expect(staffUserDetailSchema.parse(await res.json()).role).toBe('moderator');
    expect(Number(one(`SELECT COUNT(*) FROM sessions WHERE user_id = '${player}'`))).toBe(0);
    // An admin never changes their own role, so the last admin cannot demote themselves.
    expect((await h.call('PATCH', `/admin/users/${idOf('Boss')}`, { role: 'player' })).status).toBe(403);
  });

  it('invites by email; the invitee gives the consents at setup', async () => {
    expect((await h.call('POST', '/admin/users', { email: 'new@example.com', locale: 'hr' })).status).toBe(202);
    expect((await h.call('POST', '/admin/users', { email: 'player@example.com', locale: 'en' })).status).toBe(409);
    const { token } = h.outbox.lastLink();
    h.cookie = '';
    const link = await h.call('POST', '/auth/link', { purpose: 'setup', token });
    expect(await link.json()).toEqual({ next: 'setup', needsConsent: true });
    const details = { nickname: 'Rookie', password: PASSWORD, locale: 'hr', public: false };
    expect((await h.call('POST', '/auth/setup', details)).status).toBe(400);
    expect((await h.call('POST', '/auth/setup', { ...details, consent: true, age16: true })).status).toBe(200);
    expect(Number(one(`SELECT COUNT(*) FROM consents WHERE user_id = '${idOf('Rookie')}'`))).toBe(4);
  });

  it('sends a reset link, deletes players and lists the audit log', async () => {
    const player = idOf('Player');
    expect((await h.call('POST', `/admin/users/${player}/reset`)).status).toBe(202);
    expect(h.outbox.lastLink().purpose).toBe('reset');
    expect((await h.call('DELETE', `/admin/users/${idOf('Boss')}`)).status).toBe(403);
    expect((await h.call('DELETE', `/admin/users/${player}`)).status).toBe(200);
    const { entries } = auditListSchema.parse(await (await h.call('GET', '/admin/audit')).json());
    expect(entries.map((e) => e.action)).toEqual(['user-delete', 'reset-sent', 'mfa-enrolled']);
    // The deleted player's nickname is gone, so the entry no longer names them.
    expect(entries[1]).toMatchObject({ actor: 'Boss', target: null });
    expect(entries[2]).toMatchObject({ actor: 'Boss', target: 'Boss' });
  });

  it('resets a lost second factor of another staff member', async () => {
    h.cookie = '';
    await h.call('POST', '/auth/login', { email: 'mod@example.com', password: PASSWORD });
    await enrolStaff();
    h.cookie = adminCookie;
    const mod = idOf('Moddy');
    expect((await h.call('DELETE', `/admin/users/${mod}/mfa`)).status).toBe(200);
    expect(Number(one(`SELECT COUNT(*) FROM staff_mfa WHERE user_id = '${mod}'`))).toBe(0);
  });

  it('answers 503 while the MFA key is missing', async () => {
    Object.assign(h.deps, { accounts: { ...h.deps.accounts, mfaKey: null } });
    expect(await errorOf(await h.call('GET', '/admin/users'))).toBe('unavailable');
  });
});
