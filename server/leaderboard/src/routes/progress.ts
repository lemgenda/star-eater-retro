/**
 * Cloud progress, save and token routes (design Sections 6 and 7.5,
 * phases E and F). Progress writes are merges; save writes are checked
 * like a finished run so far and guarded by revisions; continuing a save
 * issues a new run ticket that carries the save's proven play time. A
 * manual slot costs a Save Token to write and a Load Token to continue.
 */
import { can, type Right } from '../../../../shared/accounts-contract.ts';
import { TICKET_TTL_MS } from '../../../../shared/leaderboard-contract.ts';
import {
  isManualSlot,
  progressSchema,
  saveSlotSchema,
  saveWriteSchema,
  slotForMode,
  tokenGainSchema,
  type Resume,
  type SaveSlot,
} from '../../../../shared/progress-contract.ts';
import { loadProgress, mergeIntoProgress } from '../accounts/cloud-progress.ts';
import type { UserRow } from '../accounts/users.ts';
import { claimRun, deleteSave, getSave, listSaves, writeSave } from '../accounts/saves.ts';
import { gainToken, refundToken, spendToken, tokensOf } from '../accounts/tokens.ts';
import { HttpError, json } from '../services/http.ts';
import { log } from '../services/log.ts';
import { elapsedSeconds, issueResumeTicket, openTicket } from '../services/run-tickets.ts';
import { validateSubmission } from '../services/score-validator.ts';
import { parse, requireRight, tierOfUser, type AuthContext } from './account-context.ts';
import { awardAchievements } from './stats.ts';

const rightOfSlot = (slot: SaveSlot): Right => {
  if (isManualSlot(slot)) return 'saveTokens';
  return slot === 'auto-campaign' ? 'campaignAutosave' : 'endlessAutosave';
};

function slotParam(ctx: AuthContext): SaveSlot {
  const parsed = saveSlotSchema.safeParse(ctx.params[0]);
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

async function saveList(ctx: AuthContext, user: UserRow): Promise<Response> {
  const tier = tierOfUser(user);
  const saves = (await listSaves(ctx.deps.db, user.id)).filter((s) => can(tier, rightOfSlot(s.slot)));
  const tokens = can(tier, 'saveTokens') ? await tokensOf(ctx.deps.db, user.id) : { save: 0, load: 0 };
  return json({ saves, tokens });
}

/** GET /me/saves: the slots this account may use, and its tokens. */
export async function getSaves(ctx: AuthContext): Promise<Response> {
  const signedIn = await requireRight(ctx, 'campaignAutosave');
  return saveList(ctx, signedIn.user);
}

/**
 * DELETE /me/saves/auto-endless: the player confirmed a new Endless run
 * (spec 20.2), so the old run's autosave goes. Manual slots stay: they
 * are snapshots the player chose to keep. Answers the slot list.
 */
export async function deleteEndlessSave(ctx: AuthContext): Promise<Response> {
  const { user } = await requireRight(ctx, 'endlessAutosave');
  const held = await deleteSave(ctx.deps.db, user.id, 'auto-endless');
  log('info', 'save.endlessReset', { held });
  return saveList(ctx, user);
}

/** POST /me/tokens/gain: a token picked up in a run, within the run's gain allowance. */
export async function postTokenGain(ctx: AuthContext): Promise<Response> {
  const { user } = await requireRight(ctx, 'saveTokens');
  const body = await parse(ctx.request, tokenGainSchema);
  const ticket = await openTicket(ctx.deps, body.runId, body.mode);
  if (!(await claimRun(ctx.deps.db, body.runId, user.id))) throw new HttpError(403, 'forbidden', 'This run belongs to another player');
  const playS = Math.min(body.playS, elapsedSeconds(ctx.deps, ticket));
  if (!(await gainToken(ctx.deps.db, user.id, body.runId, body.kind, playS))) {
    log('warning', 'token.gainRefused', { runId: body.runId, kind: body.kind, playS });
    throw new HttpError(422, 'implausible', 'No token gain allowed now');
  }
  await awardAchievements(ctx.deps.db, user.id, ctx.deps.now());
  return json(await tokensOf(ctx.deps.db, user.id));
}

/** PUT /me/saves/:slot: an autosave after a boss level, or a manual save for a Save Token. */
export async function putSave(ctx: AuthContext): Promise<Response> {
  const slot = slotParam(ctx);
  const { user } = await requireRight(ctx, rightOfSlot(slot));
  const body = await parse(ctx.request, saveWriteSchema);
  const manual = isManualSlot(slot);
  if (!manual && slotForMode(body.facts.mode) !== slot) throw new HttpError(422, 'badRequest', 'The slot does not match the run mode');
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
  if (manual && !(await spendToken(ctx.deps.db, user.id, 'save'))) throw new HttpError(409, 'noToken', 'No Save Token left');
  const revision = await writeSave(ctx.deps.db, user.id, record, body.revision, ctx.deps.now());
  if (revision === null) {
    if (manual) await refundToken(ctx.deps.db, user.id, 'save');
    throw new HttpError(409, 'conflict', 'The slot changed on another device');
  }
  return json({ revision });
}

/** POST /me/saves/:slot/resume: a new run continuing the save; a manual slot costs a Load Token. */
export async function resumeSave(ctx: AuthContext): Promise<Response> {
  const slot = slotParam(ctx);
  const { user } = await requireRight(ctx, rightOfSlot(slot));
  const save = await getSave(ctx.deps.db, user.id, slot);
  if (save === null) throw new HttpError(404, 'notFound', 'This slot is empty');
  if (isManualSlot(slot) && !(await spendToken(ctx.deps.db, user.id, 'load'))) throw new HttpError(409, 'noToken', 'No Load Token left');
  const mode = save.mode;
  const ticket = await issueResumeTicket(ctx.deps, mode, user.id, save.duration_s, save.loads + 1);
  const body: Resume = { ticket, format: save.format, data: save.data_json };
  log('info', 'save.resumed', { slot, level: save.level, ttlMs: TICKET_TTL_MS });
  return json(body, 201);
}
