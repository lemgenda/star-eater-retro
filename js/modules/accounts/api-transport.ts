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
  /** For an answer that takes longer than usual. */
  readonly timeoutMs?: number;
}

export class ApiTransport {
  readonly #base: string;
  readonly #fetch: FetchLike;

  constructor(baseUrl: string, fetchImpl: FetchLike = (input, init) => fetch(input, init)) {
    this.#base = baseUrl.replace(/\/+$/, '');
    this.#fetch = fetchImpl;
  }

  async request<T>(
    path: string,
    schema: z.ZodType<T>,
    body?: unknown,
    method: HttpMethod = body === undefined ? 'GET' : 'POST',
    options: RequestOptions = {},
  ): Promise<T> {
    const response = await this.#send(path, method, body, options);
    if (!response.ok) await this.#refuse(response, path);
    const parsed = schema.safeParse(await this.#json(response, path));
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

  /** A file kept by the Worker, for example a picture. */
  async file(path: string): Promise<Blob> {
    const response = await this.#send(path, 'GET', undefined, {});
    if (!response.ok) await this.#refuse(response, path);
    return response.blob();
  }

  async #send(path: string, method: HttpMethod, body: unknown, options: RequestOptions): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, options.timeoutMs ?? TIMEOUT_MS);
    try {
      return await this.#fetch(`${this.#base}/${API_VERSION}${path}`, {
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
  }

  async #json(response: Response, path: string): Promise<unknown> {
    try {
      return (await response.json()) as unknown;
    } catch (error) {
      logger.warning('accounts.badJson', { path, status: response.status, ...errorContext(error) });
      throw new AccountsError('invalid');
    }
  }

  /** The Worker said no: its error code, as a typed error. */
  async #refuse(response: Response, path: string): Promise<never> {
    const parsed = errorResponseSchema.safeParse(await this.#json(response, path));
    if (!parsed.success) throw new AccountsError('invalid');
    logger.info('accounts.rejected', { path, status: response.status, code: parsed.data.error });
    throw new AccountsError(parsed.data.error, parsed.data.retryAfter ?? null, parsed.data.reason ?? null);
  }

  async step(path: string, body?: unknown, method: HttpMethod = 'POST'): Promise<NextStep> {
    return (await this.request(path, nextStepSchema, body, method)).next;
  }
}
