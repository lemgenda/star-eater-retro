import { describe, expect, it, vi } from 'vitest';
import { AccountsApi } from '../../js/modules/accounts/accounts-api.ts';
import { AccountsError, ApiTransport } from '../../js/modules/accounts/api-transport.ts';
import { parseAuthLink } from '../../js/modules/accounts/auth-link.ts';
import { PwnedPasswords } from '../../js/modules/accounts/password-proof-client.ts';
import { ProgressApi } from '../../js/modules/accounts/progress-api.ts';
import { StatsApi } from '../../js/modules/accounts/stats-api.ts';
import { emptyProgress } from '../../shared/progress-contract.ts';
import { passwordProof } from '../../shared/password-proof.ts';
import { logRecords } from '../setup.ts';

const SECRET = 'a'.repeat(43);

describe('parseAuthLink', () => {
  it('reads a setup, login or reset link', () => {
    expect(parseAuthLink(`#auth=setup:${SECRET}`)).toEqual({ purpose: 'setup', token: SECRET });
    expect(parseAuthLink(`#auth=reset:${SECRET}`)).toEqual({ purpose: 'reset', token: SECRET });
  });

  it('ignores anything else', () => {
    expect(parseAuthLink('')).toBeNull();
    expect(parseAuthLink(`#auth=email-change:${SECRET}`)).toEqual({ purpose: 'email-change', token: SECRET });
    expect(parseAuthLink(`#auth=admin:${SECRET}`)).toBeNull();
    expect(parseAuthLink(`#auth=login:${SECRET}x`)).toBeNull();
  });
});

describe('AccountsApi', () => {
  it('accepts the current account contract returned by GET /me', async () => {
    const api = new AccountsApi('https://lb.example', () =>
      Promise.resolve(new Response(JSON.stringify({
        nickname: 'LemGenda',
        role: 'admin',
        tier: 'admin',
        rights: [
          'playCampaign', 'playEndless', 'cloudProgress', 'shipBaseColour',
          'shipDecalColour', 'campaignAutosave', 'endlessAutosave', 'saveTokens',
          'profile', 'styleModern', 'styleFuturistic', 'moderate', 'manageUsers',
          'sendResetToAny', 'devTools',
        ],
        locale: 'en',
      }))),
    );
    const account = await api.me();
    expect(account).toMatchObject({
      nickname: 'LemGenda',
      role: 'admin',
      tier: 'admin',
      locale: 'en',
      // A Worker from before v0.80.0 does not send it.
      givenRank: null,
    });
    expect(account?.rights).toContain('manageUsers');
    expect(account?.rights).toContain('devTools');
  });

  it('sends credentials and maps a Worker error to its code', async () => {
    const seen: RequestInit[] = [];
    const api = new AccountsApi('https://lb.example/api/', (_url, init) => {
      if (init !== undefined) seen.push(init);
      return Promise.resolve(
        new Response(JSON.stringify({ error: 'rateLimited', reason: 'slow down', retryAfter: 30 }), { status: 429 }),
      );
    });
    const failure = await api.login('a@b.co', 'pw').catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(AccountsError);
    expect(failure).toMatchObject({ code: 'rateLimited', retryAfter: 30 });
    expect(seen[0]?.credentials).toBe('include');
  });

  it('sends a proof made from the account salt, never the password', async () => {
    const calls: { url: string; body: unknown }[] = [];
    const api = new AccountsApi(
      'https://lb.example',
      (url, init) => {
        const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : null;
        calls.push({ url, body });
        if (url.endsWith('/auth/salt')) return Promise.resolve(new Response(JSON.stringify({ salt: 'AAECAwQFBgcICQoLDA0ODw' })));
        return Promise.resolve(new Response(JSON.stringify({ error: 'unauthorized', reason: 'no' }), { status: 401 }));
      },
      { isBreached: () => Promise.resolve(false) },
      10,
    );
    await expect(api.login('a@b.co', 'correct horse battery')).rejects.toMatchObject({ code: 'unauthorized' });
    expect(calls[0]).toEqual({ url: 'https://lb.example/v1/auth/salt', body: { email: 'a@b.co' } });
    const sent = JSON.stringify(calls[1]?.body);
    expect(sent).not.toContain('correct horse battery');
    expect(calls[1]?.body).toMatchObject({ password: await passwordProof('correct horse battery', 'AAECAwQFBgcICQoLDA0ODw', 10) });
  });

  it('checks a new password in the browser before anything is sent', async () => {
    let requests = 0;
    const api = new AccountsApi(
      'https://lb.example',
      () => {
        requests += 1;
        return Promise.resolve(new Response('{}'));
      },
      { isBreached: (p) => Promise.resolve(p === 'password1234567') },
      10,
    );
    await expect(api.reset('T'.repeat(43), 'short')).rejects.toMatchObject({ code: 'passwordLength' });
    await expect(api.setup('Comet', 'password1234567', 'en', false)).rejects.toMatchObject({ code: 'weakPassword' });
    expect(requests).toBe(0);
  });

  it('treats a missing session as signed out', async () => {
    const api = new AccountsApi('https://lb.example', () =>
      Promise.resolve(new Response(JSON.stringify({ error: 'unauthorized', reason: 'no' }), { status: 401 })),
    );
    expect(await api.me()).toBeNull();
  });

  it('reports a network failure as offline', async () => {
    const api = new AccountsApi('https://lb.example', () => Promise.reject(new TypeError('down')));
    await expect(api.register('a@b.co', 'en')).rejects.toMatchObject({ code: 'offline' });
  });
});

describe('Pwned Passwords check', () => {
  it('sends only a 5-character hash prefix and matches the suffix', async () => {
    const asked: string[] = [];
    // SHA-1 of "password" is 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8.
    const checker = new PwnedPasswords((url) => {
      asked.push(url);
      return Promise.resolve(new Response('1E4C9B93F3F0682250B6CF8331B7EE68FD8:3\r\n0000000000000000000000000000000000:0'));
    });
    expect(await checker.isBreached('password')).toBe(true);
    expect(asked).toEqual(['https://api.pwnedpasswords.com/range/5BAA6']);
  });

  it('skips the check when the service is unreachable', async () => {
    const checker = new PwnedPasswords(() => Promise.reject(new TypeError('network down')));
    expect(await checker.isBreached('password')).toBe(false);
  });

  it('skips the check when the service answers an error, and hides no other failure', async () => {
    const down = new PwnedPasswords(() => Promise.resolve(new Response('', { status: 503 })));
    expect(await down.isBreached('password')).toBe(false);
    expect(logRecords.map((r) => r.event)).toEqual(['accounts.breachUnavailable']);
    const broken = new PwnedPasswords(() => Promise.reject(new RangeError('bug')));
    await expect(broken.isBreached('password')).rejects.toThrow(RangeError);
  });
});

describe('ApiTransport', () => {
  const answering = (body: string, status = 200): ApiTransport =>
    new ApiTransport('https://api.example', () => Promise.resolve(new Response(body, { status })));

  it('refuses answers it cannot read, without logging their content', async () => {
    await expect(answering('<html>').step('/auth/logout')).rejects.toMatchObject({ code: 'invalid' });
    await expect(answering('{"odd":true}', 500).step('/auth/logout')).rejects.toMatchObject({ code: 'invalid' });
    await expect(answering('{"next":"private-text"}').step('/auth/logout')).rejects.toMatchObject({ code: 'invalid' });
    expect(logRecords.map((r) => r.event)).toEqual(['accounts.badJson', 'accounts.schema']);
    expect(JSON.stringify(logRecords)).not.toContain('private-text');
  });

  it('gives up on a server that never answers', async () => {
    vi.useFakeTimers();
    try {
      const transport = new ApiTransport('https://api.example', (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('aborted', 'AbortError'));
          });
        }));
      const failure = transport.step('/auth/logout').catch((error: unknown) => error);
      await vi.runAllTimersAsync();
      expect(await failure).toMatchObject({ code: 'offline' });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('statistics and progress clients', () => {
  /** Answers one body per path and records method, path and options. */
  function recording(bodies: Record<string, unknown>): { transport: ApiTransport; calls: { call: string; init: RequestInit }[] } {
    const calls: { call: string; init: RequestInit }[] = [];
    const transport = new ApiTransport('https://api.example', (url, init = {}) => {
      const path = url.replace('https://api.example/v1', '');
      calls.push({ call: `${init.method ?? 'GET'} ${path}`, init });
      return Promise.resolve(new Response(JSON.stringify(bodies[`${init.method ?? 'GET'} ${path}`] ?? { error: 'notFound' })));
    });
    return { transport, calls };
  }

  it('reports statistics, and lets the last report outlive the page', async () => {
    const mine = { stats: {}, streak: { current: 1, best: 2 }, longestSessionS: 0, achievements: [] };
    const { transport, calls } = recording({ 'POST /me/stats': { earned: ['first-blood'] }, 'GET /me/stats': mine, 'PUT /me/achievements/showcase': { ok: true } });
    const api = new StatsApi(transport);
    const report = { sessionId: '11111111-1111-4111-8111-111111111111', activeS: 1, deltas: {} };
    expect(await api.report(report)).toEqual({ earned: ['first-blood'], testShips: false });
    await api.report(report, true);
    expect(calls.map((c) => c.init.keepalive)).toEqual([undefined, true]);
    expect(await api.mine()).toMatchObject({ longestSessionS: 0 });
    await api.showcase(['first-blood']);
    expect(calls.at(-1)?.init.body).toBe('{"ids":["first-blood"]}');
  });

  it('calls the route of each progress and save action', async () => {
    const progress = emptyProgress();
    const resume = { ticket: { runId: '00000000-0000-4000-8000-000000000001', seed: 1, mode: 'campaign', issuedAt: 0, expiresAt: 1 }, data: '{}', format: 2 };
    const { transport, calls } = recording({
      'GET /me/progress': progress,
      'POST /me/progress': progress,
      'GET /me/saves': { saves: [], tokens: { save: 0, load: 0, pilot: 0 } },
      'PUT /me/saves/manual-1': { revision: 3 },
      'POST /me/saves/manual-1/resume': resume,
      'POST /me/tokens/gain': { save: 1, load: 0, pilot: 0 },
    });
    const api = new ProgressApi(transport);
    expect(await api.progress()).toEqual(progress);
    expect(await api.merge(progress)).toEqual(progress);
    expect((await api.saves()).saves).toEqual([]);
    const facts = { mode: 'campaign', level: 1, score: 0, bosses: 0, durationS: 0, continues: 0 } as const;
    expect(await api.writeSave('manual-1', { runId: resume.ticket.runId, revision: 2, format: 2, gameVer: '1.0.0', facts, data: '{}' })).toBe(3);
    expect((await api.resume('manual-1')).ticket.runId).toBe(resume.ticket.runId);
    expect(await api.gainToken({ runId: resume.ticket.runId, mode: 'campaign', kind: 'save', playS: 1 })).toEqual({ save: 1, load: 0, pilot: 0 });
    expect(calls).toHaveLength(6);
  });
});
