/** POST /v1/runs: issue a run ticket. */
import { createRunRequestSchema } from '../../../../shared/leaderboard-contract.ts';
import type { Deps } from '../env.ts';
import { HttpError, json, readJson } from '../services/http.ts';
import { checkTicketRate } from '../services/rate-limiter.ts';
import { issueTicket } from '../services/run-tickets.ts';

export async function createRun(request: Request, deps: Deps, hash: string | null): Promise<Response> {
  const parsed = createRunRequestSchema.safeParse(await readJson(request));
  if (!parsed.success) throw new HttpError(400, 'badRequest', 'Expected { mode }');
  await checkTicketRate(deps.db, hash, deps.now());
  const ticket = await issueTicket(deps, parsed.data.mode, hash);
  return json(ticket, 201);
}
