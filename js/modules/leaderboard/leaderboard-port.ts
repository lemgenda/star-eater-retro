import type {
  BoardEntry,
  BoardId,
  GameModeWire,
  RunSubmission,
  RunTicket,
  SubmitResult,
} from '../../../shared/leaderboard-contract.ts';

export type LeaderboardErrorKind = 'offline' | 'rejected' | 'rateLimited' | 'invalid';

export class LeaderboardError extends Error {
  readonly kind: LeaderboardErrorKind;
  readonly code: string | null;

  constructor(kind: LeaderboardErrorKind, message: string, code: string | null = null) {
    super(message);
    this.name = 'LeaderboardError';
    this.kind = kind;
    this.code = code;
  }
}

export interface LeaderboardPort {
  readonly online: boolean;
  createRun(mode: GameModeWire, playedS?: number): Promise<RunTicket>;
  submit(run: RunSubmission): Promise<SubmitResult>;
  board(board: BoardId, limit: number): Promise<readonly BoardEntry[]>;
}
