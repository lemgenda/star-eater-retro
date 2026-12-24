/** POST /v1/runs: issue a run ticket. Survival (`endless`) needs an account, and its run belongs to it. */
import { createRunRequestSchema } from '../../../../shared/leaderboard-contract.ts';
import type { Deps } from '../env.ts';
import { HttpError, json, readJson } from '../services/http.ts';
import { checkTicketRate } from '../services/rate-limiter.ts';
import { issueTicket } from '../services/run-tickets.ts';
import { requireRight } from './account-context.ts';

export async function createRun(request: Request, deps: Deps, hash: string | null): Promise<Response> {
  const parsed = createRunRequestSchema.safeParse(await readJson(request));
  if (!parsed.success) throw new HttpError(400, 'badRequest', 'Expected { mode }');
  await checkTicketRate(deps.db, hash, deps.now());
  const player = parsed.data.mode === 'endless' ? await requireRight({ deps, request }, 'playEndless') : null;
  const ticket = await issueTicket(deps, parsed.data.mode, hash, player?.user.id ?? null);
  return json(ticket, 201);
}
