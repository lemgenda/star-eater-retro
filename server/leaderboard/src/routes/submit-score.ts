/** POST /v1/scores: validate and store a finished run. */
import { SCORE_RULESET, boardsFor, runSubmissionSchema, type SubmitResult } from '../../../../shared/leaderboard-contract.ts';
import { startLevelFor } from '../../../../shared/score-bounds.ts';
import { campaignRewards } from '../../../../shared/pilot-rank.ts';
import { getUser } from '../accounts/users.ts';
import type { Deps } from '../env.ts';
import { rankOf } from '../services/boards.ts';
import { HttpError, json, readJson } from '../services/http.ts';
import { log } from '../services/log.ts';
import { filterName } from '../services/name-filter.ts';
import { checkSubmitRate } from '../services/rate-limiter.ts';
import { elapsedSeconds, openTicket } from '../services/run-tickets.ts';
import { validateSubmission } from '../services/score-validator.ts';
import { requireRight } from './account-context.ts';

export async function submitScore(request: Request, deps: Deps, hash: string | null): Promise<Response> {
  const parsed = runSubmissionSchema.safeParse(await readJson(request));
  if (!parsed.success) throw new HttpError(400, 'badRequest', parsed.error.issues[0]?.message ?? 'Invalid submission');
  const run = parsed.data;
  await checkSubmitRate(deps.db, hash, deps.now());
  const ticket = await openTicket(deps, run.runId, run.mode);
  // Survival needs an account, also when a campaign run went on into it.
  const survival = run.mode === 'endless' || run.level >= startLevelFor('endless');
  const signedIn = survival && ticket.user_id === null ? await requireRight({ deps, request }, 'playEndless') : null;
  const player = signedIn?.user ?? (ticket.user_id === null ? null : await getUser(deps.db, ticket.user_id));
  if (player !== null && player.status !== 'active') throw new HttpError(403, 'forbidden', 'This account cannot send scores');
  const newcomer = run.mode === 'endless' && player !== null && !campaignRewards(player.given_rank, player.endless_unlocked === 1);
  try {
    validateSubmission(run, elapsedSeconds(deps, ticket), ticket.loads);
  } catch (error) {
    if (error instanceof HttpError) log('warning', 'score.rejected', { runId: run.runId, reason: error.reason });
    throw error;
  }
  const name = filterName(run.name, ticket.seed);
  const now = deps.now();
  const results = await deps.db.batch([
    deps.db
      .prepare(
        'INSERT INTO scores (run_id, name, score, level, mode, bosses, duration_s, assist, continues, created_at, ruleset, user_id, newcomer) ' +
          'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(
        run.runId,
        name,
        run.score,
        run.level,
        run.mode,
        run.bosses,
        run.durationS,
        run.assist ? 1 : 0,
        run.continues,
        now,
        SCORE_RULESET,
        // The link to the account lets a ban hide the score.
        player?.id ?? null,
        newcomer ? 1 : 0,
      ),
    deps.db.prepare("UPDATE runs SET status = 'submitted' WHERE id = ? AND status = 'open'").bind(run.runId),
  ]);
  log('info', 'score.accepted', { runId: run.runId, score: run.score, statements: results.length });
  const boards = boardsFor(run.mode, run.assist, newcomer);
  const result: SubmitResult = {
    accepted: true,
    name,
    board: boardsFor(run.mode, run.assist).main,
    rank: await rankOf(deps.db, boards.main, run.score, now, now),
    weeklyRank: boards.weekly === null ? null : await rankOf(deps.db, boards.weekly, run.score, now, now),
    ...(newcomer ? { newcomer } : {}),
  };
  return json(result, 201);
}
