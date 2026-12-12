/**
 * Random secrets and their storage form (design Section 3). A secret is
 * 32 random bytes in base64url; only its SHA-256 hex digest is stored, so
 * a database leak yields nothing usable.
 */
import { base64url } from '../../../../shared/base64url.ts';

export { base64url, fromBase64url } from '../../../../shared/base64url.ts';

const SECRET_BYTES = 32;

const toHex = (bytes: Uint8Array): string => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

/** A fresh secret for a link or a session cookie. */
export const newSecret = (): string => base64url(crypto.getRandomValues(new Uint8Array(SECRET_BYTES)));

/** SHA-256 hex digest of a string (secrets, normalised emails). */
export async function sha256Hex(text: string): Promise<string> {
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
}

/** Constant-time comparison of equal-length byte arrays. */
export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}
