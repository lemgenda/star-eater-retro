/** The Worker entry: how its variables select the services, and the daily job. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { errorResponseSchema, runTicketSchema } from '../../../shared/leaderboard-contract.ts';
import { freshDb, type FakeD1 } from './helpers/sql-fake.ts';

const dialled = vi.hoisted((): { hostname: string; port: number }[] => []);

vi.mock('cloudflare:sockets', () => ({
  connect: (address: { hostname: string; port: number }) => {
    dialled.push(address);
    throw new Error('no sockets in this test');
  },
}));

type Env = Record<string, unknown>;

interface WorkerModule {
  default: {
    fetch: (request: Request, env: Env) => Promise<Response>;
    scheduled: (controller: null, env: Env) => Promise<void>;
  };
}

const ORIGIN = 'https://game.example';
// Loaded by name: worker.ts needs the Cloudflare types, which clash with the test's.
const { default: worker } = await vi.importActual<WorkerModule>('../src/worker.ts');

let db: FakeD1;

const env = (over: Env = {}): Env => ({
  DB: db,
  ALLOWED_ORIGINS: ORIGIN,
  IP_HASH_SALT: 'salt',
  APP_URL: 'https://game.example/',
  EMAIL_FROM: 'game@example.com',
  ...over,
});

const post = (path: string, body: unknown): Request =>
  new Request(`https://api.example/v1${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN },
    body: JSON.stringify(body),
  });

const register = (vars: Env): Promise<Response> =>
  worker.fetch(post('/auth/register', { email: 'ace@example.com', consent: true, age16: true, locale: 'en' }), env(vars));

beforeEach(async () => {
  db = await freshDb();
  dialled.length = 0;
});

describe('Worker entry', () => {
  it('serves the leaderboard without an email provider, and answers 503 for accounts', async () => {
    const run = await worker.fetch(post('/runs', { mode: 'campaign' }), env());
    expect(runTicketSchema.parse(await run.json()).mode).toBe('campaign');
    const smtp = { SMTP_HOST: 'mail.example.com', SMTP_PASSWORD: 'test-pass' };
    for (const vars of [{}, { SMTP_HOST: 'mail.example.com' }, { ...smtp, APP_URL: '' }, { ...smtp, EMAIL_FROM: '' }]) {
      const res = await register(vars);
      expect(res.status).toBe(503);
      expect(errorResponseSchema.parse(await res.json()).error).toBe('unavailable');
    }
  });

  it('prefers SMTP over Resend, on the port given or the default', async () => {
    const error = vi.spyOn(console, 'error').mockReturnValue(undefined);
    try {
      const smtp = { SMTP_HOST: 'mail.example.com', SMTP_PASSWORD: 'test-pass', EMAIL_API_KEY: 'test-key' };
      await register(smtp);
      await register({ ...smtp, SMTP_PORT: '2465', SMTP_USER: 'mailer' });
      await register({ ...smtp, SMTP_PORT: 'none' });
      expect(dialled.map((a) => [a.hostname, a.port])).toEqual([
        ['mail.example.com', 465],
        ['mail.example.com', 2465],
        ['mail.example.com', 465],
      ]);
    } finally {
      error.mockRestore();
    }
  });

  it('sends through Resend when only its key is set', async () => {
    const urls: string[] = [];
    vi.stubGlobal('fetch', (url: string) => {
      urls.push(url);
      return Promise.resolve(new Response('{}'));
    });
    try {
      expect((await register({ EMAIL_API_KEY: 'test-key', MFA_KEY: 'test-mfa' })).status).toBe(202);
      expect(urls).toEqual(['https://api.resend.com/emails']);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('cleans the database in the daily job and logs the result', async () => {
    const info = vi.spyOn(console, 'info').mockReturnValue(undefined);
    try {
      db.raw.run(`INSERT INTO runs (id, seed, mode, ip_hash, issued_at, status) VALUES ('old', 1, 'campaign', 'x', 0, 'open')`);
      await worker.scheduled(null, env());
      expect(db.raw.exec('SELECT COUNT(*) FROM runs')[0]?.values[0]?.[0]).toBe(0);
      expect(info.mock.calls.flat().join()).toContain('cleanup.done');
    } finally {
      info.mockRestore();
    }
  });
});
