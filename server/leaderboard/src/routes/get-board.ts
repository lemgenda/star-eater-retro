/** GET /v1/boards/:board?limit=N: read a board, cached for 30 s at the edge. */
import { BOARD_LIMIT_MAX, boardIdSchema, type BoardResponse } from '../../../../shared/leaderboard-contract.ts';
import type { Deps } from '../env.ts';
import { readBoard } from '../services/boards.ts';
import { HttpError, json } from '../services/http.ts';

export const DEFAULT_LIMIT = 10;

export function parseLimit(raw: string | null): number {
  if (raw === null) return DEFAULT_LIMIT;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > BOARD_LIMIT_MAX) throw new HttpError(400, 'badRequest', `limit must be 1 to ${BOARD_LIMIT_MAX}`);
  return n;
}

export async function getBoard(boardName: string, url: URL, deps: Deps): Promise<Response> {
  const board = boardIdSchema.safeParse(boardName);
  if (!board.success) throw new HttpError(404, 'notFound', 'Unknown board');
  const entries = await readBoard(deps.db, board.data, parseLimit(url.searchParams.get('limit')), deps.now());
  const body: BoardResponse = { board: board.data, entries };
  return json(body, 200, { 'cache-control': 'public, max-age=30' });
}
