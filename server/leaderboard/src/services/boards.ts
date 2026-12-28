/** Board queries: all-time, weekly and assist boards share one table. */
import { SCORE_RULESET, weekStart, type BoardEntry, type BoardId, type GameModeWire } from '../../../../shared/leaderboard-contract.ts';
import type { SqlDatabase } from '../env.ts';
import { countOf, scoreRowSchema } from './rows.ts';

interface BoardFilter {
  readonly mode: GameModeWire;
  readonly assist: 0 | 1;
  readonly since: number;
  /** Lowest ruleset listed: the current one for Endless boards. */
  readonly ruleset: number;
  /** Whether it lists the runs of newcomers or all others; null for both. */
  readonly newcomer: 0 | 1 | null;
}

const ENDLESS = SCORE_RULESET;
const ANY = 1;

function filterFor(board: BoardId, now: number): BoardFilter {
  switch (board) {
    case 'campaign':
      return { mode: 'campaign', assist: 0, since: 0, ruleset: ANY, newcomer: null };
    case 'endless':
      return { mode: 'endless', assist: 0, since: 0, ruleset: ENDLESS, newcomer: 0 };
    case 'weekly-campaign':
      return { mode: 'campaign', assist: 0, since: weekStart(now), ruleset: ANY, newcomer: null };
    case 'weekly-endless':
      return { mode: 'endless', assist: 0, since: weekStart(now), ruleset: ENDLESS, newcomer: 0 };
    case 'newcomer-endless':
      return { mode: 'endless', assist: 0, since: 0, ruleset: ENDLESS, newcomer: 1 };
    case 'weekly-newcomer':
      return { mode: 'endless', assist: 0, since: weekStart(now), ruleset: ENDLESS, newcomer: 1 };
    case 'assist-campaign':
      return { mode: 'campaign', assist: 1, since: 0, ruleset: ANY, newcomer: null };
    case 'assist-endless':
      return { mode: 'endless', assist: 1, since: 0, ruleset: ENDLESS, newcomer: null };
  }
}

export async function readBoard(db: SqlDatabase, board: BoardId, limit: number, now: number): Promise<BoardEntry[]> {
  const f = filterFor(board, now);
  const { results } = await db
    .prepare(
      'SELECT name, score, level, mode, bosses, continues, assist, created_at FROM scores ' +
        'WHERE mode = ? AND assist = ? AND hidden = 0 AND ruleset >= ? AND created_at >= ? AND newcomer = COALESCE(?, newcomer) ' +
        'ORDER BY score DESC, created_at ASC LIMIT ?',
    )
    .bind(f.mode, f.assist, f.ruleset, f.since, f.newcomer, limit)
    .all();
  return results.map((raw, i) => {
    const r = scoreRowSchema.parse(raw);
    return {
      rank: i + 1,
      name: r.name,
      score: r.score,
      level: r.level,
      mode: r.mode,
      bosses: r.bosses,
      continues: r.continues,
      assist: r.assist === 1,
      createdAt: r.created_at,
    };
  });
}

/** 1-based rank of a stored score on a board; ties rank by earlier entry. */
export async function rankOf(db: SqlDatabase, board: BoardId, score: number, createdAt: number, now: number): Promise<number> {
  const f = filterFor(board, now);
  const row = await db
    .prepare(
      'SELECT COUNT(*) AS n FROM scores WHERE mode = ? AND assist = ? AND hidden = 0 AND ruleset >= ? AND created_at >= ? AND newcomer = COALESCE(?, newcomer) ' +
        'AND (score > ? OR (score = ? AND created_at < ?))',
    )
    .bind(f.mode, f.assist, f.ruleset, f.since, f.newcomer, score, score, createdAt)
    .first();
  return countOf(row) + 1;
}
