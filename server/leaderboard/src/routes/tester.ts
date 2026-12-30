/** Beta testers report problems and answer surveys; admins read the reports. */
import {
  dueSurvey,
  fitsSurvey,
  REPORT_STATUSES,
  REPORTS_PER_DAY,
  reportSchema,
  reportStatusSchema,
  stageOf,
  surveyAnswersSchema,
  surveyOf,
  tally,
  testerUploadsSchema,
  type ReportStatus,
} from '../../../../shared/tester-contract.ts';
import {
  addAnswers,
  addReport,
  answeredSurveys,
  answersTo,
  listReports,
  playedAsTester,
  reportsSince,
  setReportStatus,
} from '../accounts/tester-feedback.ts';
import { audit } from '../accounts/audit.ts';
import { createMessage, recipientExists } from '../accounts/messages.ts';
import { endTest, setUploads, testerTeam } from '../accounts/tester-team.ts';
import type { UserRow } from '../accounts/users.ts';
import { HttpError, json } from '../services/http.ts';
import { parse, requireRight, type AuthContext } from './account-context.ts';
import { requireStaff } from './staff-guard.ts';
import { DAY_MS } from '../../../../shared/durations.ts';


async function requireTester(ctx: AuthContext): Promise<UserRow> {
  const { user } = await requireRight(ctx, 'profile');
  if (user.role !== 'tester') throw new HttpError(403, 'forbidden', 'For beta testers');
  return user;
}

/** POST /me/reports */
export async function postReport(ctx: AuthContext): Promise<Response> {
  const user = await requireTester(ctx);
  const report = await parse(ctx.request, reportSchema);
  const { db } = ctx.deps;
  const now = ctx.deps.now();
  if ((await reportsSince(db, user.id, now - DAY_MS)) >= REPORTS_PER_DAY) throw new HttpError(429, 'rateLimited', 'Too many reports today', 3600);
  await addReport(db, ctx.deps.uuid(), user.id, report, now);
  return json({ ok: true }, 201);
}

/** GET /me/surveys: the survey to ask on the start screen, or none. */
export async function getSurvey(ctx: AuthContext): Promise<Response> {
  const user = await requireTester(ctx);
  const { db } = ctx.deps;
  const played = await playedAsTester(db, user.id);
  const survey = dueSurvey(played, await answeredSurveys(db, user.id));
  return json({ due: survey?.id ?? null, stage: stageOf(played)?.id ?? null });
}

/** POST /me/surveys/:id */
export async function postSurvey(ctx: AuthContext): Promise<Response> {
  const user = await requireTester(ctx);
  const survey = surveyOf(ctx.params[0] ?? '');
  if (survey === null) throw new HttpError(404, 'notFound', 'No such survey');
  const { answers } = await parse(ctx.request, surveyAnswersSchema);
  if (!fitsSurvey(survey, answers)) throw new HttpError(400, 'badRequest', 'The answers do not fit the survey');
  const { db } = ctx.deps;
  if ((await playedAsTester(db, user.id)) < survey.hours * 3600) throw new HttpError(409, 'conflict', 'This survey is not due yet');
  if (!(await addAnswers(db, user.id, survey.id, answers, ctx.deps.now()))) throw new HttpError(409, 'conflict', 'This survey was answered already');
  return json({ ok: true }, 201);
}

const isStatus = (value: string | null): value is ReportStatus => REPORT_STATUSES.some((status) => status === value);

/** GET /admin/reports?status=open */
export async function getReports(ctx: AuthContext): Promise<Response> {
  await requireStaff(ctx, 'manageUsers');
  const status = new URL(ctx.request.url).searchParams.get('status');
  if (!isStatus(status)) throw new HttpError(400, 'badRequest', 'No such list');
  return json(await listReports(ctx.deps.db, status));
}

function formatUtcStamp(ms: number): string {
  const iso = new Date(ms).toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

/** POST /admin/reports/:id: done, or open again. Sends an inbox note when resolved. */
export async function markReport(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'manageUsers');
  const { status, version, deployedAt } = await parse(ctx.request, reportStatusSchema);
  const reportId = ctx.params[0] ?? '';
  const updated = await setReportStatus(ctx.deps.db, reportId, status);
  if (updated === null) throw new HttpError(404, 'notFound', 'No such report');
  if (status === 'done' && updated.previousStatus === 'open' && (await recipientExists(ctx.deps.db, updated.userId))) {
    const now = ctx.deps.now();
    const stamp = formatUtcStamp(deployedAt ?? now);
    const excerpt = updated.text.length > 80 ? `${updated.text.slice(0, 77).trimEnd()}...` : updated.text;
    const messageId = ctx.deps.uuid();
    const bodyEn =
      version !== undefined
        ? `Your report ("${excerpt}") was resolved in game version ${version}, deployed at ${stamp}. Thank you for testing Star Eater Retro.`
        : `Your report ("${excerpt}") was resolved at ${stamp}. Thank you for testing Star Eater Retro.`;
    const bodyHr =
      version !== undefined
        ? `Vaša prijava ("${excerpt}") riješena je u verziji igre ${version}, objavljenoj ${stamp}. Hvala na testiranju igre Star Eater Retro.`
        : `Vaša prijava ("${excerpt}") riješena je ${stamp}. Hvala na testiranju igre Star Eater Retro.`;
    await createMessage(
      ctx.deps.db,
      messageId,
      actor.user.id,
      {
        kind: 'direct',
        recipientId: updated.userId,
        titleEn: 'Feedback report resolved',
        bodyEn,
        titleHr: 'Prijava problema je riješena',
        bodyHr,
        pinned: false,
      },
      now,
    );
    await audit(ctx.deps.db, actor.user.id, 'message-sent', updated.userId, now, { messageId, reportId });
  }
  return json({ ok: true });
}

/** GET /admin/testers */
export async function getTeam(ctx: AuthContext): Promise<Response> {
  await requireStaff(ctx, 'manageUsers');
  return json(await testerTeam(ctx.deps.db));
}

/** POST /admin/testers/:id/uploads: where the tester puts screenshots and recordings. */
export async function postUploads(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'manageUsers');
  const { url } = await parse(ctx.request, testerUploadsSchema);
  const id = ctx.params[0] ?? '';
  const now = ctx.deps.now();
  if (!(await setUploads(ctx.deps.db, id, url, now))) throw new HttpError(404, 'notFound', 'No such tester');
  await audit(ctx.deps.db, actor.user.id, 'tester-uploads', id, now, { set: url !== null });
  return json({ ok: true });
}

/** POST /admin/testers/end: the test is over. Nothing brings the names back. */
export async function endBeta(ctx: AuthContext): Promise<Response> {
  const actor = await requireStaff(ctx, 'manageUsers');
  const now = ctx.deps.now();
  const testers = await endTest(ctx.deps.db, now);
  await audit(ctx.deps.db, actor.user.id, 'beta-ended', null, now, { testers });
  return json({ ok: true });
}

/** GET /admin/surveys/:id */
export async function getResults(ctx: AuthContext): Promise<Response> {
  await requireStaff(ctx, 'manageUsers');
  const survey = surveyOf(ctx.params[0] ?? '');
  if (survey === null) throw new HttpError(404, 'notFound', 'No such survey');
  return json(tally(survey, await answersTo(ctx.deps.db, survey.id)));
}
