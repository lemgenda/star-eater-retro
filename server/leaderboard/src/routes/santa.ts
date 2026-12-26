/**
 * Santa Adventure routes (docs/events/santa-season-2026.md). The calendar,
 * the lives and the Presents are the server's: a visit gets today's values,
 * and every report is checked against the time the visit has lasted.
 */
import { SANTA_2026, SANTA_SEASON, isSantaEventActive, isSantaIdentityTokenAvailable, maySantaPlay, nextSantaLivesResetAt, santaDayAt, santaPresentRarityAt, santaSkillAt } from '../../../../shared/santa-season-2026.ts';
import { presentsWithin, santaReportSchema, santaTokenSchema, type SantaAnswer, type SantaStart, type SantaStatus } from '../../../../shared/santa-contract.ts';
import { startLevelFor } from '../../../../shared/score-bounds.ts';
import { holdsNickToken, keepNickToken } from '../accounts/nick-token.ts';
import { getSantaRun, openVisit, santaBoard, writeReport, type SantaRow } from '../accounts/santa-runs.ts';
import { HttpError, json } from '../services/http.ts';
import { log } from '../services/log.ts';
import { issueEventTicket } from '../services/run-tickets.ts';
import { parse, requireRight, type AuthContext, type SignedIn } from './account-context.ts';

/** A player who may take part, while the event runs. */
async function requireSanta(ctx: AuthContext): Promise<SignedIn> {
  const signedIn = await requireRight(ctx, 'playEndless');
  if (!isSantaEventActive(ctx.deps.now())) throw new HttpError(410, 'notFound', 'Santa Adventure is over');
  if (!maySantaPlay(signedIn.user.role)) throw new HttpError(403, 'forbidden', 'Santa Adventure is not open yet');
  return signedIn;
}

async function seasonFor(ctx: AuthContext, userId: string): Promise<SantaAnswer['season']> {
  const now = ctx.deps.now();
  const token = isSantaIdentityTokenAvailable(now) && !(await holdsNickToken(ctx.deps.db, userId, now));
  return { skill: santaSkillAt(now), presentRarity: santaPresentRarityAt(now), nickTokenRarity: token ? SANTA_2026.identityTokenRarity : null };
}

/** The lives of today: those kept, or three again after midnight. */
const livesOf = (row: SantaRow | null, day: number): number => (row?.lives_day === day ? row.lives : SANTA_2026.startLives);

/** GET /santa */
export async function getSanta(ctx: AuthContext): Promise<Response> {
  const { user } = await requireSanta(ctx);
  const now = ctx.deps.now();
  const row = await getSantaRun(ctx.deps.db, SANTA_SEASON, user.id);
  const status: SantaStatus = {
    lives: livesOf(row, santaDayAt(now)),
    presents: row?.presents ?? 0,
    skill: santaSkillAt(now),
    started: row !== null,
    livesResetAt: nextSantaLivesResetAt(now),
    endsAt: SANTA_2026.endsAt,
    board: await santaBoard(ctx.deps.db, SANTA_SEASON),
  };
  return json(status);
}

/** POST /santa/runs: begin, or go on where the run was left. */
export async function startSanta(ctx: AuthContext): Promise<Response> {
  const { user } = await requireSanta(ctx);
  const now = ctx.deps.now();
  const day = santaDayAt(now);
  const row = await getSantaRun(ctx.deps.db, SANTA_SEASON, user.id);
  const lives = livesOf(row, day);
  if (lives === 0) throw new HttpError(429, 'rateLimited', 'No lives left today', Math.ceil((nextSantaLivesResetAt(now) - now) / 1000));
  const ticket = await issueEventTicket(ctx.deps, 'endless', user.id, SANTA_SEASON);
  const level = row?.level ?? startLevelFor('endless');
  await openVisit(ctx.deps.db, { season: SANTA_SEASON, userId: user.id, runId: ticket.runId, lives, day, level }, now);
  const body: SantaStart = {
    ticket,
    season: await seasonFor(ctx, user.id),
    lives,
    presents: row?.presents ?? 0,
    save: row?.data_json == null || row.format === null ? null : { format: row.format, data: row.data_json },
  };
  return json(body, 201);
}

/** The run a request speaks for, or 409 when another visit took over. */
async function openRun(ctx: AuthContext, userId: string, runId: string): Promise<SantaRow> {
  const row = await getSantaRun(ctx.deps.db, SANTA_SEASON, userId);
  if (row?.run_id !== runId) throw new HttpError(409, 'conflict', 'The run goes on elsewhere');
  return row;
}

/** PUT /santa/runs: Presents, lives and level of the open visit. */
export async function reportSanta(ctx: AuthContext): Promise<Response> {
  const { user } = await requireSanta(ctx);
  const report = await parse(ctx.request, santaReportSchema);
  const row = await openRun(ctx, user.id, report.runId);
  const now = ctx.deps.now();
  const allowed = row.run_presents + presentsWithin((now - row.run_started_at) / 1000);
  if (report.presents > allowed) {
    log('warning', 'santa.reportRefused', { runId: report.runId, presents: report.presents, allowed });
    throw new HttpError(422, 'implausible', 'More Presents than the time allows');
  }
  const day = santaDayAt(now);
  const renewed = row.lives_day !== day;
  // No lives left stays so until midnight, whatever a report says.
  const count = renewed ? SANTA_2026.startLives : row.lives === 0 ? 0 : report.lives;
  if (!(await writeReport(ctx.deps.db, SANTA_SEASON, user.id, report, { count, day }, now))) {
    throw new HttpError(409, 'conflict', 'The run goes on elsewhere');
  }
  const answer: SantaAnswer = { season: await seasonFor(ctx, user.id), newLives: renewed ? count : null };
  return json(answer);
}

/** POST /santa/nick-token: a nickname token was picked up. */
export async function gainNickToken(ctx: AuthContext): Promise<Response> {
  const { user } = await requireSanta(ctx);
  const { runId } = await parse(ctx.request, santaTokenSchema);
  await openRun(ctx, user.id, runId);
  const now = ctx.deps.now();
  const kept = isSantaIdentityTokenAvailable(now) && (await keepNickToken(ctx.deps.db, user.id, now));
  if (!kept) throw new HttpError(422, 'implausible', 'No nickname token now');
  return json({ kept });
}
