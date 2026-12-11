/**
 * Cloud progress and autosave routes (design Sections 6 and 7.5, phase E).
 * Progress writes are merges; save writes are checked like a finished run
 * so far and guarded by revisions; continuing a save issues a new run
 * ticket that carries the save's proven play time.
 */
import { can, type Right } from '../../../../shared/accounts-contract.ts';
import { TICKET_TTL_MS } from '../../../../shared/leaderboard-contract.ts';
import {
  autosaveSlotSchema,
  progressSchema,
  saveWriteSchema,
  slotForMode,
  type AutosaveSlot,
  type Resume,
} from '../../../../shared/progress-contract.ts';
import { loadProgress, mergeIntoProgress } from '../accounts/cloud-progress.ts';
import { claimRun, getSave, listSaves, writeSave } from '../accounts/saves.ts';
import { HttpError, json } from '../services/http.ts';
import { log } from '../services/log.ts';
import { elapsedSeconds, issueResumeTicket, openTicket } from '../services/run-tickets.ts';
import { validateSubmission } from '../services/score-validator.ts';
import { parse, requireUser, tierOfUser, type AuthContext, type SignedIn } from './account-context.ts';

async function requireRight(ctx: AuthContext, right: Right): Promise<SignedIn> {
  const signedIn = await requireUser(ctx);
  if (!can(tierOfUser(signedIn.user), right)) throw new HttpError(403, 'forbidden', 'Not allowed for this tier');
  return signedIn;
}

const RIGHT_OF_SLOT: Readonly<Record<AutosaveSlot, Right>> = {
  'auto-campaign': 'campaignAutosave',
  'auto-endless': 'endlessAutosave',
};

function slotParam(ctx: AuthContext): AutosaveSlot {
  const parsed = autosaveSlotSchema.safeParse(ctx.params[0]);
  if (!parsed.success) throw new HttpError(404, 'notFound', 'No such slot');
  return parsed.data;
}

/** GET /me/progress */
export async function getProgress(ctx: AuthContext): Promise<Response> {
  const { user } = await requireRight(ctx, 'cloudProgress');
  return json(await loadProgress(ctx.deps.db, user.id));
}

/** POST /me/progress: merge this device's progress; answers the merged result. */
export async function postProgress(ctx: AuthContext): Promise<Response> {
  const { user } = await requireRight(ctx, 'cloudProgress');
  const body = await parse(ctx.request, progressSchema);
  return json(await mergeIntoProgress(ctx.deps.db, user.id, body, ctx.deps.now()));
}

/** GET /me/saves: the autosave slots this account may use. */
export async function getSaves(ctx: AuthContext): Promise<Response> {
  const signedIn = await requireRight(ctx, 'campaignAutosave');
  const tier = tierOfUser(signedIn.user);
  const saves = (await listSaves(ctx.deps.db, signedIn.user.id)).filter((s) => can(tier, RIGHT_OF_SLOT[s.slot]));
  return json({ saves });
}

/** PUT /me/saves/:slot: write the run's snapshot after a boss level. */
export async function putSave(ctx: AuthContext): Promise<Response> {
  const slot = slotParam(ctx);
  const { user } = await requireRight(ctx, RIGHT_OF_SLOT[slot]);
  const body = await parse(ctx.request, saveWriteSchema);
  if (slotForMode(body.facts.mode) !== slot) throw new HttpError(422, 'badRequest', 'The slot does not match the run mode');
  const ticket = await openTicket(ctx.deps, body.runId, body.facts.mode);
  if (!(await claimRun(ctx.deps.db, body.runId, user.id))) throw new HttpError(403, 'forbidden', 'This run belongs to another player');
  try {
    // A save stands at the start of a level: the levels before it are cleared, none is a victory.
    validateSubmission({ ...body.facts, victory: false }, elapsedSeconds(ctx.deps, ticket), ticket.loads);
  } catch (error) {
    if (error instanceof HttpError) log('warning', 'save.rejected', { runId: body.runId, reason: error.reason });
    throw error;
  }
  const record = { slot, format: body.format, gameVer: body.gameVer, data: body.data, facts: body.facts, loads: ticket.loads };
  const revision = await writeSave(ctx.deps.db, user.id, record, body.revision, ctx.deps.now());
  if (revision === null) throw new HttpError(409, 'conflict', 'The slot changed on another device');
  return json({ revision });
}

/** POST /me/saves/:slot/resume: a new run continuing the save. */
export async function resumeSave(ctx: AuthContext): Promise<Response> {
  const slot = slotParam(ctx);
  const { user } = await requireRight(ctx, RIGHT_OF_SLOT[slot]);
  const save = await getSave(ctx.deps.db, user.id, slot);
  if (save === null) throw new HttpError(404, 'notFound', 'This slot is empty');
  const mode = slot === 'auto-campaign' ? 'campaign' : 'endless';
  const ticket = await issueResumeTicket(ctx.deps, mode, user.id, save.duration_s, save.loads + 1);
  const body: Resume = { ticket, format: save.format, data: save.data_json };
  log('info', 'save.resumed', { slot, level: save.level, ttlMs: TICKET_TTL_MS });
  return json(body, 201);
}
