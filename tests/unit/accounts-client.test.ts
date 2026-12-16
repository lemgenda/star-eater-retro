import { describe, expect, it } from 'vitest';
import { AccountsApi } from '../../js/modules/accounts/accounts-api.ts';
import { AccountsError } from '../../js/modules/accounts/api-transport.ts';
import { parseAuthLink } from '../../js/modules/accounts/auth-link.ts';
import { PwnedPasswords } from '../../js/modules/accounts/password-proof-client.ts';
import { passwordProof } from '../../shared/password-proof.ts';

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
});
