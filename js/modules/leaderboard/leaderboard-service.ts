/**
 * Leaderboard flow (spec 14.1): ticket on Start, submit on Game Over or
 * Victory, local top 10 always updated, failed submissions kept as pending
 * runs and retried while their ticket is valid.
 */
import * as z from 'zod';
import {
  TICKET_TTL_MS,
  runSubmissionSchema,
  type BoardEntry,
  type BoardId,
  type GameModeWire,
  type RunSubmission,
  type RunTicket,
  type SubmitResult,
} from '../../../shared/leaderboard-contract.ts';
import { errorContext, logger } from '../core/logger.ts';
import { randomSeed } from '../core/rng.ts';
import { recordHighScore } from '../persistence/high-scores.ts';
import { STORAGE_KEYS } from '../persistence/storage-keys.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import { LeaderboardError, type LeaderboardPort } from './leaderboard-port.ts';

const pendingSchema = z.array(z.object({ issuedAt: z.int(), run: runSubmissionSchema })).max(20);
type Pending = z.infer<typeof pendingSchema>;

export interface StartedRun {
  readonly ticket: RunTicket | null;
  readonly seed: number;
}

export type SubmitOutcome =
  | { status: 'ranked'; result: SubmitResult; localRank: number | null }
  | { status: 'pending'; localRank: number | null }
  | { status: 'offline'; localRank: number | null }
  | { status: 'rejected'; reason: string; localRank: number | null }
  /** Test run (admin or dev testing aids): nothing is submitted or saved. */
  | { status: 'practice'; localRank: null };

export interface FinishedRun {
  readonly name: string;
  readonly score: number;
  readonly level: number;
  readonly mode: GameModeWire;
  readonly bosses: number;
  readonly durationS: number;
  readonly assist: boolean;
  readonly continues: number;
  readonly victory: boolean;
}

export class LeaderboardService {
  readonly #port: LeaderboardPort;
  readonly #storage: StoragePort;
  readonly #now: () => number;

  constructor(port: LeaderboardPort, storage: StoragePort, now: () => number = () => Date.now()) {
    this.#port = port;
    this.#storage = storage;
    this.#now = now;
  }

  get online(): boolean {
    return this.#port.online;
  }

  /** `playedS`: how long a run that goes on was played before. */
  async startRun(mode: GameModeWire, playedS?: number): Promise<StartedRun> {
    if (!this.#port.online) return { ticket: null, seed: randomSeed() };
    try {
      const ticket = await this.#port.createRun(mode, playedS === undefined ? undefined : Math.floor(playedS));
      return { ticket, seed: ticket.seed };
    } catch (error) {
      if (!(error instanceof LeaderboardError)) throw error;
      logger.warning('leaderboard.ticketFailed', errorContext(error));
      return { ticket: null, seed: randomSeed() };
    }
  }

  #pending(): Pending {
    return this.#storage.read(STORAGE_KEYS.pendingRuns, pendingSchema) ?? [];
  }

  #savePending(list: Pending): void {
    this.#storage.write(STORAGE_KEYS.pendingRuns, list);
  }

  /** Save a pending run (replacing an earlier attempt of the same ticket). */
  savePending(ticket: RunTicket, run: FinishedRun): void {
    const submission: RunSubmission = { runId: ticket.runId, ...run };
    const list = this.#pending().filter((p) => p.run.runId !== ticket.runId);
    list.push({ issuedAt: ticket.issuedAt, run: submission });
    this.#savePending(list.slice(-20));
  }

  async finishRun(ticket: RunTicket | null, run: FinishedRun): Promise<SubmitOutcome> {
    const localRank = recordHighScore(this.#storage, {
      name: run.name,
      score: run.score,
      level: run.level,
      mode: run.mode,
      assist: run.assist,
      continues: run.continues,
      date: this.#now(),
    });
    if (ticket === null || !this.#port.online) return { status: 'offline', localRank };
    this.savePending(ticket, run);
    try {
      const result = await this.#port.submit({ runId: ticket.runId, ...run });
      this.#savePending(this.#pending().filter((p) => p.run.runId !== ticket.runId));
      return { status: 'ranked', result, localRank };
    } catch (error) {
      if (!(error instanceof LeaderboardError)) throw error;
      if (error.kind === 'rejected' || error.kind === 'invalid') {
        this.#savePending(this.#pending().filter((p) => p.run.runId !== ticket.runId));
        return { status: 'rejected', reason: error.message, localRank };
      }
      return { status: 'pending', localRank };
    }
  }

  /** Retry pending runs on launch; drops expired or rejected ones. */
  async retryPending(): Promise<number> {
    if (!this.#port.online) return 0;
    let sent = 0;
    const settled = new Set<string>();
    for (const item of this.#pending()) {
      if (this.#now() - item.issuedAt > TICKET_TTL_MS) {
        settled.add(item.run.runId);
        continue;
      }
      try {
        await this.#port.submit(item.run);
        sent += 1;
      } catch (error) {
        if (!(error instanceof LeaderboardError)) throw error;
        if (error.kind === 'offline' || error.kind === 'rateLimited') continue;
        logger.warning('leaderboard.pendingDropped', { runId: item.run.runId, kind: error.kind });
      }
      settled.add(item.run.runId);
    }
    // Read the list again: a run may have been saved while these were sent.
    this.#savePending(this.#pending().filter((p) => !settled.has(p.run.runId)));
    return sent;
  }

  board(board: BoardId, limit = 100): Promise<readonly BoardEntry[]> {
    return this.#port.board(board, limit);
  }
}
