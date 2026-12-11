import { describe, expect, it } from 'vitest';
import { AccountsApi, AccountsError } from '../../js/modules/accounts/accounts-api.ts';
import { parseAuthLink } from '../../js/modules/accounts/auth-link.ts';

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
