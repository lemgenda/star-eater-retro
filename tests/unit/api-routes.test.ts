import { describe, expect, it } from 'vitest';
import { AccountsApi } from '../../js/modules/accounts/accounts-api.ts';
import { AccountsError, ApiTransport } from '../../js/modules/accounts/api-transport.ts';
import { ProgressApi } from '../../js/modules/accounts/progress-api.ts';
import { StaffApi } from '../../js/modules/accounts/staff-api.ts';
import type { Progress, SaveWrite, TokenGain } from '../../shared/progress-contract.ts';

const BASE = 'https://lb.example';
const PASSWORD = 'correct horse battery staple';
const TOKEN = 'T'.repeat(43);

interface Sent {
  readonly method: string;
  readonly path: string;
  readonly body: unknown;
}

/** A Worker double: answers the salt lookup, refuses everything else. */
function worker(): { sent: Sent[]; fetch: (url: string, init?: RequestInit) => Promise<Response> } {
  const sent: Sent[] = [];
  return {
    sent,
    fetch: (url, init) => {
      const path = url.slice(`${BASE}/v1`.length);
      if (path === '/auth/salt') return Promise.resolve(new Response(JSON.stringify({ salt: 'AAECAwQFBgcICQoLDA0ODw' })));
      const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
      sent.push({ method: init?.method ?? 'GET', path, body });
      return Promise.resolve(new Response(JSON.stringify({ error: 'forbidden', reason: 'test' }), { status: 403 }));
    },
  };
}

/** Run a call that the double refuses, and return the request it made. */
async function routeOf(sent: Sent[], call: () => Promise<unknown>): Promise<Sent | undefined> {
  const before = sent.length;
  const failure = await call().then(
    () => null,
    (error: unknown) => error,
  );
  expect(failure).toBeInstanceOf(AccountsError);
  expect(sent).toHaveLength(before + 1);
  return sent.at(-1);
}

describe('AccountsApi routes', () => {
  const { sent, fetch } = worker();
  const api = new AccountsApi(BASE, fetch, { isBreached: () => Promise.resolve(false) }, 10);
  const cases: readonly [string, string, () => Promise<unknown>][] = [
    ['POST', '/auth/register', () => api.register('a@b.co', 'en')],
    ['POST', '/auth/login-link', () => api.loginLink('a@b.co', 'hr')],
    ['POST', '/auth/forgot', () => api.forgot('a@b.co', 'en')],
    ['POST', '/auth/link', () => api.useLink('login', TOKEN)],
    ['POST', '/auth/link', () => api.useLink('setup', TOKEN)],
    ['POST', '/auth/setup', () => api.setup('Comet', PASSWORD, 'en', true, true)],
    ['POST', '/auth/login', () => api.login('a@b.co', PASSWORD)],
    ['POST', '/auth/reset', () => api.reset(TOKEN, PASSWORD)],
    ['POST', '/auth/logout', () => api.logout(true)],
    ['GET', '/me/profile', () => api.profile()],
    ['PATCH', '/me/profile', () => api.updateProfile({ public: false })],
    ['POST', '/me/password', () => api.changePassword(PASSWORD, `${PASSWORD} two`)],
    ['POST', '/me/email', () => api.requestEmailChange('c@d.co', PASSWORD, 'en')],
    ['POST', '/auth/email-change', () => api.confirmEmailChange(TOKEN)],
    ['GET', '/me/sessions', () => api.sessions()],
    ['DELETE', '/me/sessions/a%2Fb', () => api.endSession('a/b')],
    ['GET', '/me/export', () => api.exportData()],
    ['DELETE', '/me', () => api.deleteAccount(PASSWORD)],
  ];

  it.each(cases)('%s %s', async (method, path, call) => {
    expect(await routeOf(sent, call)).toMatchObject({ method, path });
  });

  it('never sends a password, only its proof', () => {
    expect(JSON.stringify(sent)).not.toContain(PASSWORD);
  });

  it('sends the sign-up consents only for invited accounts', async () => {
    const consented = await routeOf(sent, () => api.setup('Comet', PASSWORD, 'en', false, true));
    expect(consented?.body).toMatchObject({ consent: true, age16: true, public: false });
    const plain = await routeOf(sent, () => api.setup('Comet', PASSWORD, 'en', false));
    expect(plain?.body).not.toHaveProperty('consent');
  });

  it('rethrows a refusal from /me that is not a missing session', async () => {
    await expect(api.me()).rejects.toMatchObject({ code: 'forbidden' });
  });
});

describe('ProgressApi routes', () => {
  const { sent, fetch } = worker();
  const api = new ProgressApi(new ApiTransport(BASE, fetch));
  const progress = {} as Progress;
  const save = {} as SaveWrite;
  const gain = {} as TokenGain;
  const cases: readonly [string, string, () => Promise<unknown>][] = [
    ['GET', '/me/progress', () => api.progress()],
    ['POST', '/me/progress', () => api.merge(progress)],
    ['GET', '/me/saves', () => api.saves()],
    ['PUT', '/me/saves/manual-1', () => api.writeSave('manual-1', save)],
    ['POST', '/me/saves/auto-campaign/resume', () => api.resume('auto-campaign')],
    ['POST', '/me/tokens/gain', () => api.gainToken(gain)],
  ];

  it.each(cases)('%s %s', async (method, path, call) => {
    expect(await routeOf(sent, call)).toMatchObject({ method, path });
  });
});

describe('StaffApi routes', () => {
  const { sent, fetch } = worker();
  const accounts = new AccountsApi(BASE, fetch, { isBreached: () => Promise.resolve(false) }, 10);
  const api = new StaffApi(accounts.transport, accounts.prover);
  const cases: readonly [string, string, () => Promise<unknown>][] = [
    ['GET', '/me/mfa', () => api.mfaStatus()],
    ['POST', '/me/mfa/enrol', () => api.enrol(PASSWORD)],
    ['POST', '/me/mfa/confirm', () => api.confirm('123456')],
    ['POST', '/me/mfa/verify', () => api.verify({ recoveryCode: 'abcd-efgh' })],
    ['GET', '/admin/users?q=a%26b', () => api.users('a&b')],
    ['GET', '/admin/users/u%2F1', () => api.user('u/1')],
    ['GET', '/profiles/Star%20Eater', () => api.publicProfile('Star Eater')],
    ['GET', '/admin/users/u1/profile', () => api.fullProfile('u1')],
    ['GET', '/admin/users/u1/pictures/p1', () => api.picture('u1', 'p1')],
    ['POST', '/admin/users/u1/ban', () => api.ban('u1', 'spam', 7)],
    ['POST', '/admin/users/u1/unban', () => api.unban('u1')],
    ['POST', '/admin/scores/42/hide', () => api.hideScore(42, true)],
    ['PATCH', '/admin/users/u1', () => api.setRole('u1', 'moderator')],
    ['DELETE', '/admin/users/u1', () => api.deleteUser('u1')],
    ['POST', '/admin/users/u1/reset', () => api.sendReset('u1')],
    ['DELETE', '/admin/users/u1/mfa', () => api.resetMfa('u1')],
    ['POST', '/admin/users', () => api.invite('new@b.co', 'hr')],
    ['GET', '/admin/audit', () => api.audit()],
  ];

  it.each(cases)('%s %s', async (method, path, call) => {
    expect(await routeOf(sent, call)).toMatchObject({ method, path });
  });
});
