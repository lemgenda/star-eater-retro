import { describe, expect, it } from 'vitest';
import { clearedSessionCookie, crossSiteCookie, SESSION_COOKIE, sessionCookie } from '../src/accounts/sessions.ts';
import { isCrossSite } from '../src/services/cors.ts';
import { harness, OTHER_SITE, PASSWORD } from './helpers/account-harness.ts';

/**
 * Browsers refuse a `__Host-` cookie unless it is Secure, has no Domain and
 * has `Path=/`; a narrower path makes the session vanish without an error.
 */
function hostPrefixRulesHold(header: string): boolean {
  const attributes = header.split(';').map((part) => part.trim());
  return (
    attributes[0]?.startsWith('__Host-') === true &&
    attributes.includes('Path=/') &&
    attributes.includes('Secure') &&
    !attributes.some((part) => part.toLowerCase().startsWith('domain='))
  );
}

describe('session cookie', () => {
  it('keeps the __Host- prefix rules when issued', () => {
    expect(SESSION_COOKIE.startsWith('__Host-')).toBe(true);
    expect(hostPrefixRulesHold(sessionCookie('secret', 61_000, 1_000))).toBe(true);
  });

  it('keeps the __Host- prefix rules when cleared', () => {
    expect(hostPrefixRulesHold(clearedSessionCookie())).toBe(true);
  });
});

describe('session cookie on another site', () => {
  const from = (origin: string | null): boolean =>
    isCrossSite(new Request('https://game.example/api/v1/me', origin === null ? {} : { headers: { origin } }));

  it('knows the own site from another one', () => {
    expect([from(null), from('null'), from('https://game.example'), from('https://www.game.example')]).toEqual([false, false, false, false]);
    expect([from(OTHER_SITE), from('http://localhost:5173'), from('https://notgame.example')]).toEqual([true, true, true]);
  });

  it('keeps the __Host- prefix rules there', () => {
    expect(hostPrefixRulesHold(crossSiteCookie(sessionCookie('secret', 61_000, 1_000)))).toBe(true);
    expect(hostPrefixRulesHold(crossSiteCookie(clearedSessionCookie()))).toBe(true);
  });

  it('signs in, stays signed in and signs out from both sites', async () => {
    const h = await harness();
    await h.signUp();
    const cookieOf = async (origin: string, path: string, body: unknown): Promise<string> => {
      h.origin = origin;
      return (await h.call('POST', path, body)).headers.get('set-cookie') ?? '';
    };
    const login = { email: 'ace@example.com', password: PASSWORD };
    expect(await cookieOf('https://game.example', '/auth/login', login)).toMatch(/; HttpOnly; Secure; SameSite=Lax$/);
    expect(await cookieOf(OTHER_SITE, '/auth/login', login)).toMatch(/; HttpOnly; Secure; SameSite=None; Partitioned$/);
    expect((await h.call('GET', '/me')).status).toBe(200);
    expect(await cookieOf(OTHER_SITE, '/auth/logout', { everywhere: false })).toMatch(/Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned$/);
    expect((await h.call('GET', '/me')).status).toBe(401);
  });

  it('refuses a site that is not on the list, with the cookie too', async () => {
    const h = await harness();
    await h.signUp();
    h.origin = 'https://evil.example';
    const answer = await h.call('POST', '/auth/logout', { everywhere: false });
    expect([answer.status, answer.headers.get('set-cookie')]).toEqual([403, null]);
  });
});
