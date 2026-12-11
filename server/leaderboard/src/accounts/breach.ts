/**
 * Breached-password check (decision 5) through the Pwned Passwords range
 * API: only the first 5 hex characters of the password's SHA-1 leave the
 * Worker (k-anonymity), with response padding on. If the service cannot be
 * reached the check is skipped and logged, so an outage never blocks
 * sign-up; the length rule still applies.
 */
import { log } from '../services/log.ts';
import type { FetchLike } from './email.ts';

export interface BreachChecker {
  isBreached(password: string): Promise<boolean>;
}

const RANGE_URL = 'https://api.pwnedpasswords.com/range/';

async function sha1Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export class PwnedPasswords implements BreachChecker {
  readonly #fetch: FetchLike;

  constructor(fetchImpl: FetchLike) {
    this.#fetch = fetchImpl;
  }

  async isBreached(password: string): Promise<boolean> {
    const hash = await sha1Hex(password);
    const prefix = hash.slice(0, 5);
    const suffix = hash.slice(5);
    let body: string;
    try {
      const response = await this.#fetch(`${RANGE_URL}${prefix}`, { headers: { 'add-padding': 'true' } });
      if (!response.ok) {
        log('warning', 'breach.unavailable', { status: response.status });
        return false;
      }
      body = await response.text();
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
      log('warning', 'breach.unreachable', { error: error.message });
      return false;
    }
    return body.split('\n').some((line) => {
      const [candidate, count] = line.trim().split(':');
      return candidate === suffix && Number(count) > 0;
    });
  }
}
