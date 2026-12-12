import { describe, expect, it } from 'vitest';
import { clearedSessionCookie, SESSION_COOKIE, sessionCookie } from '../src/accounts/sessions.ts';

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
