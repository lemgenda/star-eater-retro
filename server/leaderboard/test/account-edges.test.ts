/** Refusals and rare states of the account, staff and score routes. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { meSchema, mfaEnrolSchema, mfaStatusSchema, profileSchema, sessionListSchema, staffUserDetailSchema } from '../../../shared/accounts-contract.ts';
import { boardResponseSchema, errorResponseSchema, runTicketSchema } from '../../../shared/leaderboard-contract.ts';
import { emptyProgress, progressSchema, saveListSchema } from '../../../shared/progress-contract.ts';
import { validRun } from '../../../tests/helpers/runs.ts';
import { EmailSendError, ResendSender } from '../src/accounts/email.ts';
import { fromBase32, stepAt, totpCode } from '../src/accounts/totp.ts';
import { FREE_LOGIN_FAILURES } from '../src/accounts/auth-limits.ts';
import { handle } from '../src/router.ts';
import { HOURLY_LIMIT } from '../src/services/rate-limiter.ts';
import { validateSubmission } from '../src/services/score-validator.ts';
import { harness, NEW_PASSWORD, PASSWORD, WRONG_PASSWORD, type Harness } from './helpers/account-harness.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const ORIGIN = 'https://game.example';
const PLAYER = 'player@example.com';

let h: Harness;

const errorOf = async (res: Response): Promise<string> => errorResponseSchema.parse(await res.json()).error;
const sql = (query: string): void => {
  h.db.raw.run(query);
};
const one = (query: string): unknown => h.db.raw.exec(query)[0]?.values[0]?.[0];
const idOf = (nickname: string): string => String(one(`SELECT id FROM users WHERE nickname = '${nickname}'`));
const signIn = (email: string, password = PASSWORD): Promise<Response> => {
  h.cookie = '';
  return h.call('POST', '/auth/login', { email, password });
};

async function enrol(): Promise<void> {
  const { secret } = mfaEnrolSchema.parse(await (await h.call('POST', '/me/mfa/enrol', { password: PASSWORD })).json());
  const code = await totpCode(fromBase32(secret), stepAt(h.deps.clock));
  expect((await h.call('POST', '/me/mfa/confirm', { code })).status).toBe(200);
}

/** Sign up `nickname`, give the role and pass the second factor. */
async function staff(nickname: string, role: 'moderator' | 'admin'): Promise<string> {
  h.cookie = '';
  await h.signUp(`${nickname.toLowerCase()}@example.com`, nickname);
  sql(`UPDATE users SET role = '${role}' WHERE nickname = '${nickname}'`);
  await enrol();
  return h.cookie;
}

beforeEach(async () => {
  h = await harness();
  await h.signUp(PLAYER, 'Player');
});

describe('moderator limits', () => {
  it('lets only an admin lift the ban of a moderator', async () => {
    const admin = await staff('Boss', 'admin');
    await staff('Moddy', 'moderator');
    const other = await staff('Second', 'moderator');
    h.cookie = admin;
    expect((await h.call('POST', `/admin/users/${idOf('Moddy')}/ban`, { reason: 'Misused the tools', days: null })).status).toBe(200);
    h.cookie = other;
    expect((await h.call('POST', `/admin/users/${idOf('Moddy')}/unban`)).status).toBe(403);
    expect(one(`SELECT status FROM users WHERE nickname = 'Moddy'`)).toBe('banned');
    h.cookie = admin;
    expect((await h.call('POST', `/admin/users/${idOf('Moddy')}/unban`)).status).toBe(200);
  });

  it('keeps email search and email addresses for admins', async () => {
    await staff('Moddy', 'moderator');
    expect((await h.call('GET', '/admin/users?q=player%40example.com')).status).toBe(403);
    const detail = staffUserDetailSchema.parse(await (await h.call('GET', `/admin/users/${idOf('Player')}`)).json());
    expect(detail.email).toBeNull();
  });
});

describe('moderation states', () => {
  it('hides and shows one score, but never one that a ban hides', async () => {
    await staff('Moddy', 'moderator');
    const id = idOf('Player');
    sql(`INSERT INTO runs (id, seed, mode, ip_hash, issued_at, status, user_id) VALUES ('run-1', 1, 'campaign', 'x', 0, 'submitted', '${id}')`);
    sql(`INSERT INTO scores (run_id, name, score, level, mode, bosses, duration_s, created_at, user_id) VALUES ('run-1', 'Player', 500, 3, 'campaign', 0, 60, 0, '${id}')`);
    const path = `/admin/scores/${String(one('SELECT id FROM scores'))}/hide`;
    expect((await h.call('POST', path, { hidden: true })).status).toBe(200);
    expect(one('SELECT hidden FROM scores')).toBe(1);
    expect((await h.call('POST', path, { hidden: false })).status).toBe(200);
    expect(one('SELECT hidden FROM scores')).toBe(0);
    await h.call('POST', `/admin/users/${id}/ban`, { reason: 'Cheating', days: null });
    expect((await h.call('POST', path, { hidden: false })).status).toBe(404);
    expect(one('SELECT hidden FROM scores')).toBe(2);
    expect((await h.call('POST', '/admin/scores/999/hide', { hidden: true })).status).toBe(404);
  });

  it('refuses a second ban, an unban without a ban, and accounts that are gone', async () => {
    await staff('Boss', 'admin');
    const id = idOf('Player');
    expect((await h.call('POST', `/admin/users/${id}/unban`)).status).toBe(409);
    expect((await h.call('POST', `/admin/users/${id}/ban`, { reason: 'Cheating', days: 1 })).status).toBe(200);
    expect((await h.call('POST', `/admin/users/${id}/ban`, { reason: 'Cheating', days: 1 })).status).toBe(409);
    expect((await h.call('PATCH', `/admin/users/${id}`, { role: 'moderator' })).status).toBe(409);
    expect((await h.call('POST', `/admin/users/${id}/reset`)).status).toBe(409);
    await h.call('DELETE', `/admin/users/${id}`);
    expect((await h.call('GET', `/admin/users/${id}`)).status).toBe(404);
    expect((await h.call('GET', '/admin/users/00000000-0000-4000-8000-00000000ffff')).status).toBe(404);
  });

  it('clears the second factor of a demoted moderator, and never one of their own', async () => {
    await staff('Moddy', 'moderator');
    await staff('Boss', 'admin');
    const moderator = idOf('Moddy');
    expect((await h.call('PATCH', `/admin/users/${moderator}`, { role: 'player' })).status).toBe(200);
    expect(one(`SELECT COUNT(*) FROM staff_mfa WHERE user_id = '${moderator}'`)).toBe(0);
    expect((await h.call('DELETE', `/admin/users/${idOf('Boss')}/mfa`)).status).toBe(403);
  });
});

describe('second factor states', () => {
  it('needs an enrolment before a code, and the current factor before a new one', async () => {
    sql(`UPDATE users SET role = 'moderator' WHERE nickname = 'Player'`);
    expect(mfaStatusSchema.parse(await (await h.call('GET', '/me/mfa')).json()).state).not.toBe('enrolled');
    expect((await h.call('POST', '/me/mfa/confirm', { code: '000000' })).status).toBe(409);
    expect((await h.call('POST', '/me/mfa/verify', { code: '000000' })).status).toBe(409);
    await enrol();
    await signIn(PLAYER);
    expect(await errorOf(await h.call('POST', '/me/mfa/enrol', { password: PASSWORD }))).toBe('mfaRequired');
  });
});

describe('sign-in states', () => {
  it('lifts a timed ban that has run out when the player signs in', async () => {
    await staff('Boss', 'admin');
    await h.call('POST', `/admin/users/${idOf('Player')}/ban`, { reason: 'Cheating', days: 1 });
    expect(await errorOf(await signIn(PLAYER))).toBe('banned');
    h.deps.clock += DAY_MS + 1;
    expect(meSchema.parse(await (await signIn(PLAYER)).json()).nickname).toBe('Player');
    expect(one(`SELECT status FROM users WHERE nickname = 'Player'`)).toBe('active');
  });

  it('gives a permanent ban no end to wait for', async () => {
    await staff('Boss', 'admin');
    await h.call('POST', `/admin/users/${idOf('Player')}/ban`, { reason: 'Cheating', days: null });
    const body = errorResponseSchema.parse(await (await signIn(PLAYER)).json());
    expect(body).toMatchObject({ error: 'banned', reason: 'Cheating' });
    expect(body.retryAfter).toBeUndefined();
  });

  it('stores a stronger password hash at the next sign-in, and the password still works', async () => {
    const before = one(`SELECT password_hash FROM users WHERE nickname = 'Player'`);
    Object.assign(h.deps, { accounts: { ...h.deps.accounts, passwordIterations: 2000 } });
    expect((await signIn(PLAYER)).status).toBe(200);
    const after = one(`SELECT password_hash FROM users WHERE nickname = 'Player'`);
    expect(after).not.toBe(before);
    expect(String(after)).toContain('$2000$');
    expect((await signIn(PLAYER)).status).toBe(200);
  });

  it('signs out one device, every device, or nobody when signed out', async () => {
    const first = h.cookie;
    await signIn(PLAYER);
    const second = h.cookie;
    await h.call('POST', '/auth/logout', { everywhere: false });
    h.cookie = second;
    expect((await h.call('GET', '/me')).status).toBe(401);
    h.cookie = first;
    expect((await h.call('GET', '/me')).status).toBe(200);
    await signIn(PLAYER);
    await h.call('POST', '/auth/logout', { everywhere: true });
    h.cookie = first;
    expect((await h.call('GET', '/me')).status).toBe(401);
    h.cookie = '';
    expect((await h.call('POST', '/auth/logout', { everywhere: true })).status).toBe(200);
  });

  it('refuses reset and address links that are made up', async () => {
    const token = 'x'.repeat(43);
    expect(await errorOf(await h.call('POST', '/auth/reset', { token, password: NEW_PASSWORD }))).toBe('linkInvalid');
    expect(await errorOf(await h.call('POST', '/auth/email-change', { token }))).toBe('linkInvalid');
  });

  it('refuses an address that someone else took before the link was used', async () => {
    await h.call('POST', '/me/email', { email: 'new@example.com', password: PASSWORD, locale: 'en' });
    const { token } = h.outbox.lastLink();
    h.cookie = '';
    await h.signUp('new@example.com', 'Quicker');
    expect((await h.call('POST', '/auth/email-change', { token })).status).toBe(409);
    expect(one(`SELECT email FROM users WHERE nickname = 'Player'`)).toBe(PLAYER);
  });

  it('caps the emails one client can cause', async () => {
    const answers: number[] = [];
    for (let i = 0; i < 11; i++) {
      answers.push((await h.call('POST', '/auth/forgot', { email: `nobody${String(i)}@example.com`, locale: 'en' }, '203.0.113.99')).status);
    }
    // Only sent emails count, so asking for unknown addresses is never refused.
    expect(new Set(answers)).toEqual(new Set([202]));
    const registered: number[] = [];
    for (let i = 0; i < 11; i++) {
      const body = { email: `new${String(i)}@example.com`, consent: true, age16: true, locale: 'en' };
      registered.push((await h.call('POST', '/auth/register', body, '203.0.113.99')).status);
    }
    expect(registered).toEqual([...Array.from({ length: 10 }, () => 202), 429]);
  });
});

describe('own account', () => {
  it('keeps an admin account from deleting itself', async () => {
    await staff('Boss', 'admin');
    expect((await h.call('DELETE', '/me', { password: PASSWORD })).status).toBe(403);
    expect(one(`SELECT status FROM users WHERE nickname = 'Boss'`)).toBe('active');
  });

  it('clears the cookie when the current session is signed out from the list', async () => {
    const { sessions } = sessionListSchema.parse(await (await h.call('GET', '/me/sessions')).json());
    const res = await h.call('DELETE', `/me/sessions/${sessions[0]?.id ?? ''}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('set-cookie')).toContain('Max-Age=0');
    expect((await h.call('GET', '/me')).status).toBe(401);
  });

  it('refuses a blocked nickname at setup', async () => {
    h.cookie = '';
    await h.call('POST', '/auth/register', { email: 'new@example.com', consent: true, age16: true, locale: 'en' });
    await h.call('POST', '/auth/link', { purpose: 'setup', token: h.outbox.lastLink().token });
    const res = await h.call('POST', '/auth/setup', { nickname: 'Kurac', password: PASSWORD, locale: 'en', public: false });
    expect(await errorOf(res)).toBe('nicknameRejected');
  });

  it('answers 404 for a session or a pilot that does not exist', async () => {
    expect((await h.call('DELETE', '/me/sessions/0000000000000000')).status).toBe(404);
    expect((await h.call('GET', '/profiles/Nobody')).status).toBe(404);
    expect((await h.call('GET', '/profiles/x')).status).toBe(404);
  });

  it('changes nothing when a rename asks for a blocked or taken nickname', async () => {
    h.cookie = '';
    await h.signUp('other@example.com', 'Other');
    expect(await errorOf(await h.call('PATCH', '/me/profile', { nickname: 'Player' }))).toBe('conflict');
    expect(await errorOf(await h.call('PATCH', '/me/profile', { nickname: 'Kurac' }))).toBe('nicknameRejected');
    expect(profileSchema.parse(await (await h.call('GET', '/me/profile')).json()).nickname).toBe('Other');
  });
});

describe('stored progress and saves', () => {
  it('reads a damaged stored column as empty and keeps the other', async () => {
    const progress = emptyProgress();
    progress.meta.bestLevel = 12;
    progress.hangar.counters.ionPulses = 4;
    await h.call('POST', '/me/progress', progress);
    sql(`UPDATE profiles SET hangar_json = '{broken'`);
    const warn = vi.spyOn(console, 'warn').mockReturnValue(undefined);
    try {
      const read = progressSchema.parse(await (await h.call('GET', '/me/progress')).json());
      expect(read.meta.bestLevel).toBe(12);
      expect(read.hangar).toEqual(emptyProgress().hangar);
      expect(warn.mock.calls.flat().join()).toContain('progress.badJson');
    } finally {
      warn.mockRestore();
    }
  });

  it('refuses a save in the slot of the other mode', async () => {
    const { runId } = runTicketSchema.parse(await (await h.call('POST', '/runs', { mode: 'endless' })).json());
    const facts = { mode: 'endless', level: 80, score: 0, bosses: 0, durationS: 0, continues: 0 };
    const res = await h.call('PUT', '/me/saves/auto-campaign', { runId, revision: 0, format: 1, gameVer: '0.21.0', facts, data: '{}' });
    expect(res.status).toBe(422);
    expect(saveListSchema.parse(await (await h.call('GET', '/me/saves')).json()).saves).toEqual([]);
  });

  it('gives no token for a run that belongs to another player', async () => {
    const ace = emptyProgress();
    ace.meta.endlessUnlocked = true;
    await h.call('POST', '/me/progress', ace);
    const { runId } = runTicketSchema.parse(await (await h.call('POST', '/runs', { mode: 'endless' })).json());
    h.cookie = '';
    await h.signUp('other@example.com', 'Other');
    sql(`UPDATE runs SET user_id = '${idOf('Other')}' WHERE id = '${runId}'`);
    await signIn(PLAYER);
    h.deps.clock += 600_000;
    expect((await h.call('POST', '/me/tokens/gain', { runId, mode: 'endless', kind: 'save', playS: 500 })).status).toBe(403);
  });
});

describe('score submissions', () => {
  it('refuses a malformed run, and too many scores in an hour', async () => {
    expect(await errorOf(await h.call('POST', '/scores', { score: 'lots' }))).toBe('badRequest');
    const ticket = async (): Promise<string> => runTicketSchema.parse(await (await h.call('POST', '/runs', { mode: 'campaign' })).json()).runId;
    const hash = String((await ticket(), one('SELECT ip_hash FROM runs')));
    const now = h.deps.clock;
    for (let i = 0; i < HOURLY_LIMIT; i++) {
      // Tickets from before the hour, so only the score limit is reached.
      sql(`INSERT INTO runs (id, seed, mode, ip_hash, issued_at, status) VALUES ('old-${String(i)}', 1, 'campaign', '${hash}', ${String(now - 2 * 3_600_000)}, 'submitted')`);
      sql(`INSERT INTO scores (run_id, name, score, level, mode, bosses, duration_s, created_at) VALUES ('old-${String(i)}', 'Ace', 1, 1, 'campaign', 0, 1, ${String(now)})`);
    }
    expect(await errorOf(await h.call('POST', '/scores', validRun({ runId: await ticket() })))).toBe('rateLimited');
  });

  it('lists Survival on a board of its own until the campaign is finished', async () => {
    const fly = async (score: number): Promise<unknown> => {
      const { runId } = runTicketSchema.parse(await (await h.call('POST', '/runs', { mode: 'endless' })).json());
      h.deps.clock += 3_600_000;
      return (await h.call('POST', '/scores', validRun({ runId, mode: 'endless', level: 78, bosses: 5, score, durationS: 600 }))).json();
    };
    const scores = async (board: string): Promise<number[]> =>
      boardResponseSchema.parse(await (await h.call('GET', `/boards/${board}`)).json()).entries.map((entry) => entry.score);
    expect(await fly(500)).toMatchObject({ board: 'endless', newcomer: true, rank: 1, weeklyRank: 1 });
    const finished = emptyProgress();
    finished.meta.endlessUnlocked = true;
    await h.call('POST', '/me/progress', finished);
    const later = await fly(400);
    expect(later).toMatchObject({ board: 'endless', rank: 1 });
    expect(later).not.toHaveProperty('newcomer');
    expect([await scores('newcomer-endless'), await scores('weekly-newcomer')]).toEqual([[500], [500]]);
    expect([await scores('endless'), await scores('weekly-endless')]).toEqual([[400], [400]]);
  });

  it('accepts a victory only in the campaign', () => {
    const run = { mode: 'endless', score: 0, level: 80, bosses: 0, durationS: 10, continues: 0, victory: true } as const;
    expect(() => {
      validateSubmission(run, 100);
    }).toThrow('victoryOutsideCampaign');
  });
});

describe('requests without a client address', () => {
  // The harness always sends an address, so these requests are built here.
  const call = (method: string, path: string, body?: unknown): Promise<Response> => {
    const headers = new Headers({ 'content-type': 'application/json', origin: ORIGIN });
    if (h.cookie !== '') headers.set('cookie', h.cookie);
    return handle(
      new Request(`https://api.example/v1${path}`, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }),
      h.deps,
      [ORIGIN],
    );
  };

  it('still limits failed sign-ins by the email address', async () => {
    h.cookie = '';
    const answers: number[] = [];
    for (let i = 0; i <= FREE_LOGIN_FAILURES; i++) {
      answers.push((await call('POST', '/auth/login', { email: PLAYER, password: WRONG_PASSWORD })).status);
    }
    expect(answers).toEqual([...Array.from({ length: FREE_LOGIN_FAILURES }, () => 401), 429]);
  });

  it('still limits a wrong password on the account itself, and still starts runs', async () => {
    const answers: number[] = [];
    for (let i = 0; i <= FREE_LOGIN_FAILURES; i++) {
      answers.push((await call('DELETE', '/me', { password: WRONG_PASSWORD })).status);
    }
    expect(answers.at(-1)).toBe(429);
    expect((await call('POST', '/runs', { mode: 'campaign' })).status).toBe(201);
  });
});

describe('Resend sender', () => {
  const message = { to: 'pilot@example.com', subject: 'Hi', text: 'Hello' };

  it('sends plain text with the key, and fails when the provider refuses', async () => {
    const seen: { url: string; init: RequestInit | undefined }[] = [];
    let status = 200;
    const sender = new ResendSender('test-key', 'game@example.com', (url, init) => {
      seen.push({ url, init });
      return Promise.resolve(new Response('{}', { status }));
    });
    await sender.send(message);
    expect(new Headers(seen[0]?.init?.headers).get('authorization')).toBe('Bearer test-key');
    expect(seen[0]?.init?.body).toBe(JSON.stringify({ from: 'game@example.com', to: [message.to], subject: 'Hi', text: 'Hello' }));
    status = 422;
    const error = vi.spyOn(console, 'error').mockReturnValue(undefined);
    try {
      await expect(sender.send(message)).rejects.toThrow(EmailSendError);
      expect(error.mock.calls.flat().join()).not.toContain('pilot@example.com');
    } finally {
      error.mockRestore();
    }
  });
});
