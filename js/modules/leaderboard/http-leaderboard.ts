/** HTTP adapter for the Cloudflare Worker (guide 8.17). */
import type * as z from 'zod';
import {
  API_VERSION,
  boardResponseSchema,
  errorResponseSchema,
  runTicketSchema,
  submitResultSchema,
  type BoardEntry,
  type BoardId,
  type GameModeWire,
  type RunSubmission,
  type RunTicket,
  type SubmitResult,
} from '../../../shared/leaderboard-contract.ts';
import { errorContext, logger } from '../core/logger.ts';
import { LeaderboardError, type LeaderboardPort } from './leaderboard-port.ts';

const TIMEOUT_MS = 5000;

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export class HttpLeaderboard implements LeaderboardPort {
  readonly online = true;
  readonly #base: string;
  readonly #fetch: FetchLike;

  constructor(baseUrl: string, fetchImpl: FetchLike = (input, init) => fetch(input, init)) {
    this.#base = baseUrl.replace(/\/+$/, '');
    this.#fetch = fetchImpl;
  }

  async #request<T>(path: string, schema: z.ZodType<T>, init: RequestInit = {}): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, TIMEOUT_MS);
    let response: Response;
    try {
      response = await this.#fetch(`${this.#base}/${API_VERSION}${path}`, {
        ...init,
        signal: controller.signal,
        headers: { 'content-type': 'application/json' },
      });
    } catch (error) {
      logger.warning('leaderboard.network', { path, ...errorContext(error) });
      throw new LeaderboardError('offline', 'Leaderboard unreachable');
    } finally {
      clearTimeout(timer);
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch (error) {
      logger.warning('leaderboard.badJson', { path, status: response.status, ...errorContext(error) });
      throw new LeaderboardError('invalid', 'Malformed response');
    }
    if (!response.ok) {
      const parsed = errorResponseSchema.safeParse(body);
      const code = parsed.success ? parsed.data.error : null;
      logger.warning('leaderboard.rejected', { path, status: response.status, code });
      if (response.status === 429) throw new LeaderboardError('rateLimited', 'Too many requests', code);
      // Signed out in the meantime: the score waits for the next sign-in.
      if (response.status === 401) throw new LeaderboardError('offline', 'Not signed in', code);
      if (response.status >= 500) throw new LeaderboardError('offline', 'Server error', code);
      throw new LeaderboardError('rejected', parsed.success ? (parsed.data.reason ?? code ?? 'rejected') : 'rejected', code);
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      logger.warning('leaderboard.schema', { path });
      throw new LeaderboardError('invalid', 'Response failed validation');
    }
    return parsed.data;
  }

  /** Runs and scores carry the session cookie: Survival needs an account. */
  createRun(mode: GameModeWire, playedS?: number): Promise<RunTicket> {
    return this.#request('/runs', runTicketSchema, { method: 'POST', credentials: 'include', body: JSON.stringify({ mode, playedS }) });
  }

  submit(run: RunSubmission): Promise<SubmitResult> {
    return this.#request('/scores', submitResultSchema, { method: 'POST', credentials: 'include', body: JSON.stringify(run) });
  }

  async board(board: BoardId, limit: number): Promise<readonly BoardEntry[]> {
    const res = await this.#request(`/boards/${board}?limit=${limit}`, boardResponseSchema);
    return res.entries;
  }
}

/** Used when no leaderboard URL is configured (local play, forks). */
export class OfflineLeaderboard implements LeaderboardPort {
  readonly online = false;

  createRun(): Promise<RunTicket> {
    return Promise.reject(new LeaderboardError('offline', 'No leaderboard configured'));
  }

  submit(): Promise<SubmitResult> {
    return Promise.reject(new LeaderboardError('offline', 'No leaderboard configured'));
  }

  board(): Promise<readonly BoardEntry[]> {
    return Promise.reject(new LeaderboardError('offline', 'No leaderboard configured'));
  }
}
