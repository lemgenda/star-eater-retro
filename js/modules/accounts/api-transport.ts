/**
 * The HTTP layer shared by the account and staff clients: JSON over
 * fetch with credentials (the session is an HttpOnly cookie), a timeout,
 * Zod validation and typed errors carrying the Worker's error code.
 */
import type * as z from 'zod';
import { nextStepSchema, type NextStep } from '../../../shared/accounts-contract.ts';
import { API_VERSION, errorResponseSchema, type ErrorCode } from '../../../shared/leaderboard-contract.ts';
import { errorContext, logger } from '../core/logger.ts';

const TIMEOUT_MS = 10_000;

/** Worker codes, plus the browser's own: offline, an invalid answer, a password of the wrong length. */
export type AccountsErrorCode = ErrorCode | 'offline' | 'invalid' | 'passwordLength';

export class AccountsError extends Error {
  readonly code: AccountsErrorCode;
  readonly retryAfter: number | null;
  /** The Worker's reason, for example a ban reason shown to the player. */
  readonly reason: string | null;

  constructor(code: AccountsErrorCode, retryAfter: number | null = null, reason: string | null = null) {
    super(code);
    this.name = 'AccountsError';
    this.code = code;
    this.retryAfter = retryAfter;
    this.reason = reason;
  }
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  /** Let the request outlive the page (a report sent on page hide). */
  readonly keepalive?: boolean;
}

export class ApiTransport {
  readonly #base: string;
  readonly #fetch: FetchLike;

  constructor(baseUrl: string, fetchImpl: FetchLike = (input, init) => fetch(input, init)) {
    this.#base = baseUrl.replace(/\\/+$/, '');
    this.#fetch = fetchImpl;
  }

  async request<T>(
    path: string,
    schema: z.ZodType<T>,
    body?: unknown,
    method: HttpMethod = body === undefined ? 'GET' : 'POST',
    options: RequestOptions = {},
  ): Promise<T> {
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
        ...(options.keepalive === true ? { keepalive: true } : {}),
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
      if (!parsed.success) throw new AccountsError('invalid');
      logger.info('accounts.rejected', { path, status: response.status, code: parsed.data.error });
      throw new AccountsError(parsed.data.error, parsed.data.retryAfter ?? null, parsed.data.reason ?? null);
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success) {
      // Paths and issue codes are sufficient to diagnose contract drift.
      // Never log the response body or Zod's received input.
      logger.warning('accounts.schema', {
        path,
        issues: parsed.error.issues.map((issue) => ({
          code: issue.code,
          path: issue.path.map(String),
        })),
      });
      throw new AccountsError('invalid');
    }
    return parsed.data;
  }

  async step(path: string, body?: unknown, method: HttpMethod = 'POST'): Promise<NextStep> {
    return (await this.request(path, nextStepSchema, body, method)).next;
  }
}
