/**
 * A signed-in test client for account routes: a fresh database, a
 * recording email outbox, a cookie jar and a helper that signs a player
 * up and in.
 */
import { expect } from 'vitest';
import type { EmailMessage, EmailSender } from '../../src/accounts/email.ts';
import { SESSION_COOKIE } from '../../src/accounts/sessions.ts';
import { handle } from '../../src/router.ts';
import { freshDb, testDeps, type FakeD1, type TestDeps } from './sql-fake.ts';

/** The page and the API; a test may move the page to another site. */
const ORIGIN = 'https://game.example';
export const OTHER_SITE = 'https://pilot.github.io';
/** Password proofs as the browser sends them (43 base64url characters). */
export const PASSWORD = 'correct-horse-battery-staple-proof---------';
export const WRONG_PASSWORD = 'not-the-password-proof---------------------';
export const NEW_PASSWORD = 'a-brand-new-passphrase-proof---------------';
/** A fixed 32-byte test key (base64url), never used outside tests. */
const MFA_TEST_KEY = 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8';

class Outbox implements EmailSender {
  readonly sent: EmailMessage[] = [];

  send(message: EmailMessage): Promise<void> {
    this.sent.push(message);
    return Promise.resolve();
  }

  lastLink(): { purpose: string; token: string } {
    const match = /#auth=([a-z-]+):([A-Za-z0-9_-]{43})/.exec(this.sent.at(-1)?.text ?? '');
    if (match?.[1] === undefined || match[2] === undefined) throw new Error('no link in the last email');
    return { purpose: match[1], token: match[2] };
  }
}

export interface Harness {
  readonly db: FakeD1;
  readonly deps: TestDeps;
  readonly outbox: Outbox;
  cookie: string;
  /** Where the page is served from. */
  origin: string;
  call(method: string, path: string, body?: unknown, ip?: string): Promise<Response>;
  /** Register, set up and sign in; the jar then holds a full session. */
  signUp(email?: string, nickname?: string): Promise<void>;
}

export async function harness(): Promise<Harness> {
  const db = await freshDb();
  const outbox = new Outbox();
  const deps = Object.assign(testDeps(db), {
    accounts: {
      email: outbox,
      appUrl: `${ORIGIN}/`,
      passwordIterations: 1000,
      mfaKey: MFA_TEST_KEY,
    },
  });
  const h: Harness = {
    db,
    deps,
    outbox,
    cookie: '',
    origin: ORIGIN,
    async call(method, path, body, ip = '203.0.113.7') {
      const headers = new Headers({ 'content-type': 'application/json', origin: h.origin, 'cf-connecting-ip': ip });
      if (h.cookie !== '') headers.set('cookie', h.cookie);
      const init: RequestInit = body === undefined ? { method, headers } : { method, headers, body: JSON.stringify(body) };
      const res = await handle(new Request(`${ORIGIN}/api/v1${path}`, init), deps, [ORIGIN, OTHER_SITE]);
      const set = res.headers.get('set-cookie');
      if (set !== null) {
        const value = /^__Host-session=([^;]*)/.exec(set)?.[1] ?? '';
        h.cookie = value === '' ? '' : `${SESSION_COOKIE}=${value}`;
      }
      return res;
    },
    async signUp(email = 'ace@example.com', nickname = 'StarAce') {
      await h.call('POST', '/auth/register', { email, consent: true, age16: true, locale: 'en' });
      await h.call('POST', '/auth/link', { purpose: 'setup', token: outbox.lastLink().token });
      await h.call('POST', '/auth/setup', { nickname, password: PASSWORD, locale: 'en', public: false });
      const res = await h.call('POST', '/auth/login', { email, password: PASSWORD });
      expect(res.status).toBe(200);
    },
  };
  return h;
}
