import { beforeEach, describe, expect, it } from 'vitest';
import { meSchema, nextStepSchema, saltSchema } from '../../../shared/accounts-contract.ts';
import { errorResponseSchema } from '../../../shared/leaderboard-contract.ts';
import { EMAILS_PER_ADDRESS_HOUR, FREE_LOGIN_FAILURES, loginDelaySeconds } from '../src/accounts/auth-limits.ts';
import type { EmailMessage, EmailSender } from '../src/accounts/email.ts';
import { linkEmail, linkUrl } from '../src/accounts/email-templates.ts';
import { SESSION_COOKIE } from '../src/accounts/sessions.ts';
import { handle } from '../src/router.ts';
import { freshDb, testDeps, type FakeD1, type TestDeps } from './helpers/sql-fake.ts';

const ORIGIN = 'https://game.example';
const BASE = 'https://game.example/api/v1';
const APP = 'https://game.example/';
const PASSWORD = 'correct-horse-battery-staple-proof---------';
const WRONG = 'not-the-password-proof---------------------';

class Outbox implements EmailSender {
  readonly sent: EmailMessage[] = [];

  send(message: EmailMessage): Promise<void> {
    this.sent.push(message);
    return Promise.resolve();
  }

  /** The link secret and purpose from the last email. */
  lastLink(): { purpose: string; token: string } {
    const match = /#auth=([a-z-]+):([A-Za-z0-9_-]{43})/.exec(this.sent.at(-1)?.text ?? '');
    if (match?.[1] === undefined || match[2] === undefined) throw new Error('no link in the last email');
    return { purpose: match[1], token: match[2] };
  }
}

let db: FakeD1;
let deps: TestDeps;
let outbox: Outbox;
let cookie = '';

beforeEach(async () => {
  db = await freshDb();
  outbox = new Outbox();
  // Keep the object testDeps returns: its clock reads `deps.clock` from it.
  deps = Object.assign(testDeps(db), {
    accounts: {
      email: outbox,
      appUrl: APP,
      passwordIterations: 1000,
      mfaKey: null,
    },
  });
  cookie = '';
});

async function call(path: string, body?: unknown, ip = '203.0.113.7'): Promise<Response> {
  const headers = new Headers({ 'content-type': 'application/json', origin: ORIGIN, 'cf-connecting-ip': ip });
  if (cookie !== '') headers.set('cookie', cookie);
  const init: RequestInit = body === undefined ? { method: 'GET', headers } : { method: 'POST', headers, body: JSON.stringify(body) };
  const res = await handle(new Request(`${BASE}${path}`, init), deps, [ORIGIN]);
  const set = res.headers.get('set-cookie');
  if (set !== null) {
    const value = /^__Host-session=([^;]*)/.exec(set)?.[1] ?? '';
    cookie = value === '' ? '' : `${SESSION_COOKIE}=${value}`;
  }
  return res;
}

const errorOf = async (res: Response): Promise<string> => errorResponseSchema.parse(await res.json()).error;
const nextOf = async (res: Response): Promise<string> => nextStepSchema.parse(await res.json()).next;
const register = (email = 'ace@example.com', ip?: string): Promise<Response> =>
  call('/auth/register', { email, consent: true, age16: true, locale: 'en' }, ip);

/** Register, open the setup link and finish setup; leaves the player signed out. */
async function signUp(email = 'ace@example.com', nickname = 'StarAce'): Promise<void> {
  await register(email);
  await call('/auth/link', { purpose: 'setup', token: outbox.lastLink().token });
  const res = await call('/auth/setup', { nickname, password: PASSWORD, locale: 'en', public: false });
  expect(await nextOf(res)).toBe('login');
}

describe('registration and setup', () => {
  it('answers the same for new and known addresses and records consents', async () => {
    const first = await register();
    expect(first.status).toBe(202);
    expect(await nextOf(first)).toBe('checkEmail');
    expect(outbox.lastLink().purpose).toBe('setup');
    expect(Number(db.raw.exec('SELECT COUNT(*) FROM consents')[0]?.values[0]?.[0])).toBe(4);
    await call('/auth/link', { purpose: 'setup', token: outbox.lastLink().token });
    await call('/auth/setup', { nickname: 'StarAce', password: PASSWORD, locale: 'en', public: false });
    const again = await register();
    expect(again.status).toBe(202);
    expect(await nextOf(again)).toBe('checkEmail');
    expect(outbox.lastLink().purpose).toBe('login');
  });

  it('requires both confirmations', async () => {
    const res = await call('/auth/register', { email: 'ace@example.com', consent: true, age16: false, locale: 'en' });
    expect(res.status).toBe(400);
    expect(outbox.sent).toHaveLength(0);
  });

  it('opens a setup session from the link, once', async () => {
    await register();
    const { token } = outbox.lastLink();
    expect(await nextOf(await call('/auth/link', { purpose: 'setup', token }))).toBe('setup');
    expect(cookie).not.toBe('');
    cookie = '';
    expect(await errorOf(await call('/auth/link', { purpose: 'setup', token }))).toBe('linkInvalid');
  });

  it('rejects taken and blocked choices, then signs the player out', async () => {
    await signUp('one@example.com', 'StarAce');
    await register('two@example.com');
    await call('/auth/link', { purpose: 'setup', token: outbox.lastLink().token });
    const taken = await call('/auth/setup', { nickname: 'starace', password: PASSWORD, locale: 'hr', public: true });
    expect(taken.status).toBe(409);
    const raw = await call('/auth/setup', { nickname: 'Comet', password: 'a plain password', locale: 'hr', public: true });
    expect(raw.status).toBe(400);
    const ok = await call('/auth/setup', { nickname: 'Comet', password: PASSWORD, locale: 'hr', public: true });
    expect(await nextOf(ok)).toBe('login');
    expect(cookie).toBe('');
  });

  it('refuses setup without a setup session', async () => {
    const res = await call('/auth/setup', { nickname: 'Comet', password: PASSWORD, locale: 'en', public: false });
    expect(await errorOf(res)).toBe('unauthorized');
  });
});

describe('login, me and logout', () => {
  it('signs in with the password and reports tier and rights', async () => {
    await signUp();
    const res = await call('/auth/login', { email: 'ACE@example.com ', password: PASSWORD });
    expect(res.status).toBe(200);
    const me = meSchema.parse(await res.json());
    expect(me).toMatchObject({ nickname: 'StarAce', tier: 'pilot', role: 'player' });
    expect(me.rights).toContain('cloudProgress');
    expect(me.rights).not.toContain('saveTokens');
    expect(meSchema.parse(await (await call('/me')).json()).nickname).toBe('StarAce');
  });

  it('gives one answer for a wrong password and an unknown address', async () => {
    await signUp();
    const wrong = await call('/auth/login', { email: 'ace@example.com', password: WRONG });
    const unknown = await call('/auth/login', { email: 'nobody@example.com', password: PASSWORD });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(await wrong.json()).toEqual(await unknown.json());
  });

  it('slows down repeated failures without locking the account for good', async () => {
    await signUp();
    for (let i = 0; i < FREE_LOGIN_FAILURES; i++) {
      await call('/auth/login', { email: 'ace@example.com', password: WRONG });
    }
    const blocked = await call('/auth/login', { email: 'ace@example.com', password: PASSWORD });
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('retry-after')).toBe(String(loginDelaySeconds(FREE_LOGIN_FAILURES)));
    deps.clock += 16 * 60 * 1000;
    expect((await call('/auth/login', { email: 'ace@example.com', password: PASSWORD })).status).toBe(200);
  });

  it('signs in from an emailed login link', async () => {
    await signUp();
    await call('/auth/login-link', { email: 'ace@example.com', locale: 'hr' });
    expect(outbox.sent.at(-1)?.subject).toContain('prijavu');
    const res = await call('/auth/link', { purpose: 'login', token: outbox.lastLink().token });
    expect(meSchema.parse(await res.json()).nickname).toBe('StarAce');
  });

  it('signs out this device', async () => {
    await signUp();
    await call('/auth/login', { email: 'ace@example.com', password: PASSWORD });
    const saved = cookie;
    expect(await nextOf(await call('/auth/logout', { everywhere: false }))).toBe('signedOut');
    cookie = saved;
    expect((await call('/me')).status).toBe(401);
  });
});

describe('forgot and reset', () => {
  it('sends a reset link only to active accounts, with the same answer', async () => {
    await signUp();
    const before = outbox.sent.length;
    expect((await call('/auth/forgot', { email: 'nobody@example.com', locale: 'en' })).status).toBe(202);
    expect(outbox.sent).toHaveLength(before);
    expect((await call('/auth/forgot', { email: 'ace@example.com', locale: 'en' })).status).toBe(202);
    expect(outbox.lastLink().purpose).toBe('reset');
  });

  it('sets a new password and signs out every device', async () => {
    await signUp();
    await call('/auth/login', { email: 'ace@example.com', password: PASSWORD });
    const oldSession = cookie;
    await call('/auth/forgot', { email: 'ace@example.com', locale: 'en' });
    const next = WRONG.replace('not', 'new');
    expect(await nextOf(await call('/auth/reset', { token: outbox.lastLink().token, password: next }))).toBe('login');
    cookie = oldSession;
    expect((await call('/me')).status).toBe(401);
    cookie = '';
    expect((await call('/auth/login', { email: 'ace@example.com', password: PASSWORD })).status).toBe(401);
    expect((await call('/auth/login', { email: 'ace@example.com', password: next })).status).toBe(200);
  });
});

describe('password salt', () => {
  const saltOf = async (body: object): Promise<string> => {
    const res = await call('/auth/salt', body);
    expect(res.status).toBe(200);
    return saltSchema.parse(await res.json()).salt;
  };

  it('gives one stable salt per account, and a stable made-up one for unknown addresses', async () => {
    await signUp();
    const known = await saltOf({ email: 'ace@example.com' });
    expect(await saltOf({ email: 'ACE@example.com ' })).toBe(known);
    const unknown = await saltOf({ email: 'nobody@example.com' });
    expect(unknown).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(await saltOf({ email: 'nobody@example.com' })).toBe(unknown);
    expect(unknown).not.toBe(known);
  });

  it('finds the salt by session and by reset link without using the link up', async () => {
    await signUp();
    const known = await saltOf({ email: 'ace@example.com' });
    await call('/auth/login', { email: 'ace@example.com', password: PASSWORD });
    expect(await saltOf({})).toBe(known);
    cookie = '';
    expect((await call('/auth/salt', {})).status).toBe(401);
    await call('/auth/forgot', { email: 'ace@example.com', locale: 'en' });
    const token = outbox.lastLink().token;
    expect(await saltOf({ token })).toBe(known);
    expect(await nextOf(await call('/auth/reset', { token, password: PASSWORD }))).toBe('login');
    expect((await call('/auth/salt', { token })).status).toBe(400);
  });
});

describe('abuse limits and availability', () => {
  it('caps emails to one address per hour', async () => {
    for (let i = 0; i < EMAILS_PER_ADDRESS_HOUR; i++) expect((await register()).status).toBe(202);
    expect((await register()).status).toBe(429);
  });

  it('answers 503 while accounts are not configured', async () => {
    deps = { ...deps, accounts: null };
    expect(await errorOf(await register())).toBe('unavailable');
  });

  it('also answers without the api prefix and allows credentials from the game origin', async () => {
    const res = await handle(
      new Request('https://lb.example/v1/me', { headers: { origin: ORIGIN } }),
      deps,
      [ORIGIN],
    );
    expect(res.status).toBe(401);
    expect(res.headers.get('access-control-allow-credentials')).toBe('true');
  });
});

describe('email links', () => {
  it('puts the secret in the link fragment', () => {
    const url = linkUrl('https://game.example/index.html#old', 'reset', 'S'.repeat(43));
    expect(url).toBe(`https://game.example/index.html#auth=reset:${'S'.repeat(43)}`);
    expect(linkEmail('a@b.co', 'setup', url, 'hr').text).toContain(url);
  });
});
