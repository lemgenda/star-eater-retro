/**
 * The browser side of password proofs (accounts decision 5, revised in
 * v0.26.0): fetch the account's salt, stretch the password into a proof,
 * and check a new password's length and breach status here, since the
 * Worker only ever sees the proof.
 */
import { PASSWORD_MAX, PASSWORD_MIN, saltSchema } from '../../../shared/accounts-contract.ts';
import { passwordProof } from '../../../shared/password-proof.ts';
import { errorContext, logger } from '../core/logger.ts';
import { AccountsError, type ApiTransport, type FetchLike } from './api-transport.ts';

/** Which account's salt: by email (sign-in), by reset link, or the current session. */
export type SaltLookup = { readonly email: string } | { readonly token: string } | Record<string, never>;

export interface BreachChecker {
  isBreached(password: string): Promise<boolean>;
}

const RANGE_URL = 'https://api.pwnedpasswords.com/range/';

async function sha1Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

/**
 * Pwned Passwords range API: only the first 5 hex characters of the
 * password's SHA-1 leave the browser (k-anonymity), with response padding.
 * If the service cannot be reached the check is skipped and logged, so an
 * outage never blocks sign-up; the length rule still applies.
 */
export class PwnedPasswords implements BreachChecker {
  readonly #fetch: FetchLike;

  constructor(fetchImpl: FetchLike = (input, init) => fetch(input, init)) {
    this.#fetch = fetchImpl;
  }

  async isBreached(password: string): Promise<boolean> {
    const hash = await sha1Hex(password);
    const suffix = hash.slice(5);
    let body: string;
    try {
      const response = await this.#fetch(`${RANGE_URL}${hash.slice(0, 5)}`, { headers: { 'add-padding': 'true' } });
      if (!response.ok) {
        logger.warning('accounts.breachUnavailable', { status: response.status });
        return false;
      }
      body = await response.text();
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
      logger.warning('accounts.breachUnreachable', errorContext(error));
      return false;
    }
    return body.split('\n').some((line) => {
      const [candidate, count] = line.trim().split(':');
      return candidate === suffix && Number(count) > 0;
    });
  }
}

export class PasswordProver {
  readonly #transport: ApiTransport;
  readonly #breach: BreachChecker;
  readonly #iterations: number | undefined;

  /** `iterations` is only for tests; the default is the OWASP count. */
  constructor(transport: ApiTransport, breach: BreachChecker = new PwnedPasswords(), iterations?: number) {
    this.#transport = transport;
    this.#breach = breach;
    this.#iterations = iterations;
  }

  /** The proof the Worker checks or stores instead of the password. */
  async proof(password: string, lookup: SaltLookup): Promise<string> {
    const { salt } = await this.#transport.request('/auth/salt', saltSchema, lookup);
    return passwordProof(password, salt, this.#iterations);
  }

  /** Length and breach rules for a new password, before any proof is made. */
  async checkNew(password: string): Promise<void> {
    if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) throw new AccountsError('passwordLength');
    if (await this.#breach.isBreached(password)) throw new AccountsError('weakPassword');
  }
}
