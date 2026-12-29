/** POST /v1/runs: issue a run ticket. Survival (`endless`) needs an account, and its run belongs to it. */
import { createRunRequestSchema } from '../../../../shared/leaderboard-contract.ts';
import type { Deps } from '../env.ts';
import { HttpError, json, readJson } from '../services/http.ts';
import { checkTicketRate } from '../services/rate-limiter.ts';
import { issueTicket, provenPlay } from '../services/run-tickets.ts';
import { requireRight } from './account-context.ts';

export async function createRun(request: Request, deps: Deps, hash: string | null): Promise<Response> {
  const parsed = createRunRequestSchema.safeParse(await readJson(request));
  if (!parsed.success) throw new HttpError(400, 'badRequest', 'Expected { mode }');
  await checkTicketRate(deps.db, hash, deps.now());
  const player = parsed.data.mode === 'endless' ? await requireRight({ deps, request }, 'playEndless') : null;
  const { mode, playedS = 0 } = parsed.data;
  const credit = player === null || playedS === 0 ? 0 : await provenPlay(deps, player.user.id, playedS);
  const ticket = await issueTicket(deps, mode, hash, player?.user.id ?? null, credit);
  return json(ticket, 201);
}
