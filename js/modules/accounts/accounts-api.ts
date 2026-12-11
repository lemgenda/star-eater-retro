/**
 * HTTP client for the account routes (docs/accounts-design.md, Section 12).
 * The session lives in an HttpOnly cookie the page never sees, so every
 * request includes credentials and the Worker decides what the player may
 * do.
 */
import * as z from 'zod';
import {
  meSchema,
  nextStepSchema,
  profileSchema,
  publicProfileSchema,
  sessionListSchema,
  type Me,
  type NextStep,
  type Profile,
  type ProfileUpdate,
  type PublicProfile,
  type SessionInfo,
} from '../../../shared/accounts-contract.ts';
import { API_VERSION, errorResponseSchema, type ErrorCode } from '../../../shared/leaderboard-contract.ts';
import { errorContext, logger } from '../core/logger.ts';

const TIMEOUT_MS = 10_000;

export type AccountsErrorCode = ErrorCode | 'offline' | 'invalid';

export class AccountsError extends Error {
  readonly code: AccountsErrorCode;
  readonly retryAfter: number | null;

  constructor(code: AccountsErrorCode, retryAfter: number | null = null) {
    super(code);
    this.name = 'AccountsError';
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
export type Locale = 'en' | 'hr';

export class AccountsApi {
  readonly #base: string;
  readonly #fetch: FetchLike;

  constructor(baseUrl: string, fetchImpl: FetchLike = (input, init) => fetch(input, init)) {
    this.#base = baseUrl.replace(/\/+$/, '');
    this.#fetch = fetchImpl;
  }

  async #request<T>(path: string, schema: z.ZodType<T>, body?: unknown, method = body === undefined ? 'GET' : 'POST'): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, TIMEOUT_MS);
    let response: Response;
    try {
      response = await this.#fetch(`${this.#base}/${API_VERSION}${path}`, {
        method,
        credentials: 'include',
        signal: controller.signal,
        headers: { 'content-type': 'application/json' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch (error) {
      logger.warning('accounts.network', { path, ...errorContext(error) });
      throw new AccountsError('offline');
    } finally {
      clearTimeout(timer);
    }
    let json: unknown;
    try {
      json = await response.json();
    } catch (error) {
      logger.warning('accounts.badJson', { path, status: response.status, ...errorContext(error) });
      throw new AccountsError('invalid');
    }
    if (!response.ok) {
      const parsed = errorResponseSchema.safeParse(json);
      const code = parsed.success ? parsed.data.error : 'invalid';
      logger.info('accounts.rejected', { path, status: response.status, code });
      throw new AccountsError(code, parsed.success ? (parsed.data.retryAfter ?? null) : null);
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success) {
      logger.warning('accounts.schema', { path });
      throw new AccountsError('invalid');
    }
    return parsed.data;
  }

  async #step(path: string, body: unknown, method = 'POST'): Promise<NextStep> {
    return (await this.#request(path, nextStepSchema, body, method)).next;
  }

  register(email: string, locale: Locale): Promise<NextStep> {
    return this.#step('/auth/register', { email, consent: true, age16: true, locale });
  }

  loginLink(email: string, locale: Locale): Promise<NextStep> {
    return this.#step('/auth/login-link', { email, locale });
  }

  forgot(email: string, locale: Locale): Promise<NextStep> {
    return this.#step('/auth/forgot', { email, locale });
  }

  /** A setup link answers 'setup'; a login link signs in and answers the account. */
  async useLink(purpose: 'setup' | 'login', token: string): Promise<NextStep | Me> {
    if (purpose === 'setup') return this.#step('/auth/link', { purpose, token });
    return this.#request('/auth/link', meSchema, { purpose, token });
  }

  setup(nickname: string, password: string, locale: Locale, isPublic: boolean): Promise<NextStep> {
    return this.#step('/auth/setup', { nickname, password, locale, public: isPublic });
  }

  login(email: string, password: string): Promise<Me> {
    return this.#request('/auth/login', meSchema, { email, password });
  }

  reset(token: string, password: string): Promise<NextStep> {
    return this.#step('/auth/reset', { token, password });
  }

  logout(everywhere: boolean): Promise<NextStep> {
    return this.#step('/auth/logout', { everywhere });
  }

  /** The signed-in account, or null when there is no session. */
  async me(): Promise<Me | null> {
    try {
      return await this.#request('/me', meSchema);
    } catch (error) {
      if (error instanceof AccountsError && (error.code === 'unauthorized' || error.code === 'unavailable')) return null;
      throw error;
    }
  }

  profile(): Promise<Profile> {
    return this.#request('/me/profile', profileSchema);
  }

  updateProfile(update: ProfileUpdate): Promise<Profile> {
    return this.#request('/me/profile', profileSchema, update, 'PATCH');
  }

  changePassword(current: string, next: string): Promise<NextStep> {
    return this.#step('/me/password', { current, next });
  }

  requestEmailChange(email: string, password: string, locale: Locale): Promise<NextStep> {
    return this.#step('/me/email', { email, password, locale });
  }

  confirmEmailChange(token: string): Promise<NextStep> {
    return this.#step('/auth/email-change', { token });
  }

  async sessions(): Promise<SessionInfo[]> {
    return (await this.#request('/me/sessions', sessionListSchema)).sessions;
  }

  endSession(id: string): Promise<NextStep> {
    return this.#step(`/me/sessions/${encodeURIComponent(id)}`, undefined, 'DELETE');
  }

  /** The data export as pretty-printed JSON text, ready to save. */
  async exportData(): Promise<string> {
    const data = await this.#request('/me/export', z.record(z.string(), z.unknown()));
    return JSON.stringify(data, null, 2);
  }

  deleteAccount(password: string): Promise<NextStep> {
    return this.#step('/me', { password }, 'DELETE');
  }

  publicProfile(nickname: string): Promise<PublicProfile> {
    return this.#request(`/profiles/${encodeURIComponent(nickname)}`, publicProfileSchema);
  }
}
