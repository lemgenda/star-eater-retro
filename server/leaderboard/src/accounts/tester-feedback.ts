/** Problem reports and survey answers of the beta testers. */
import * as z from 'zod';
import {
  REPORT_LIST_MAX,
  reportListSchema,
  surveyAnswersSchema,
  type ReportListing,
  type ReportStatus,
  type SurveyAnswers,
  type TesterReport,
} from '../../../../shared/tester-contract.ts';
import type { SqlDatabase } from '../env.ts';
import { countOf } from '../services/rows.ts';

const reportRowSchema = z.object({
  id: z.string(),
  nickname: z.string().nullable(),
  kind: z.string(),
  text: z.string(),
  place_json: z.string(),
  status: z.string(),
  created_at: z.number().int(),
});

export async function addReport(db: SqlDatabase, id: string, userId: string, report: TesterReport, now: number): Promise<void> {
  await db
    .prepare('INSERT INTO tester_reports (id, user_id, kind, text, place_json, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, userId, report.kind, report.text, JSON.stringify(report.place), now)
    .run();
}

export async function reportsSince(db: SqlDatabase, userId: string, since: number): Promise<number> {
  return countOf(await db.prepare('SELECT COUNT(*) AS n FROM tester_reports WHERE user_id = ? AND created_at >= ?').bind(userId, since).first());
}

/** Newest first. */
export async function listReports(db: SqlDatabase, status: ReportStatus): Promise<ReportListing> {
  const { results } = await db
    .prepare(
      'SELECT r.id, u.nickname, r.kind, r.text, r.place_json, r.status, r.created_at FROM tester_reports r LEFT JOIN users u ON u.id = r.user_id WHERE r.status = ? ORDER BY r.created_at DESC, r.id LIMIT ?',
    )
    .bind(status, REPORT_LIST_MAX)
    .all();
  const reports = results
    .map((row) => reportRowSchema.parse(row))
    .map(({ place_json: place, created_at: createdAt, ...rest }) => ({ ...rest, place: JSON.parse(place) as unknown, createdAt }));
  const open = countOf(await db.prepare("SELECT COUNT(*) AS n FROM tester_reports WHERE status = 'open'").first());
  return reportListSchema.parse({ reports, open });
}

export interface ReportUpdate {
  readonly userId: string;
  readonly text: string;
  readonly previousStatus: ReportStatus;
}

/** Update a report's status; returns its prior row or null when missing. */
export async function setReportStatus(db: SqlDatabase, id: string, status: ReportStatus): Promise<ReportUpdate | null> {
  const row = await db
    .prepare('SELECT user_id, text, status FROM tester_reports WHERE id = ?')
    .bind(id)
    .first();
  if (row === null) return null;
  const parsed = z
    .object({ user_id: z.string(), text: z.string(), status: z.enum(['open', 'done']) })
    .parse(row);
  await db.prepare('UPDATE tester_reports SET status = ? WHERE id = ?').bind(status, id).run();
  return { userId: parsed.user_id, text: parsed.text, previousStatus: parsed.status };
}

/** Seconds played since the account became a tester's; play from before does not count. */
export async function playedAsTester(db: SqlDatabase, userId: string): Promise<number> {
  const row = await db
    .prepare('SELECT SUM(p.active_s) AS played FROM play_sessions p JOIN users u ON u.id = p.user_id WHERE u.id = ? AND p.started_at >= u.tester_since')
    .bind(userId)
    .first();
  return z.object({ played: z.number().nullable() }).parse(row ?? { played: null }).played ?? 0;
}

export async function answeredSurveys(db: SqlDatabase, userId: string): Promise<Set<string>> {
  const { results } = await db.prepare('SELECT survey FROM survey_answers WHERE user_id = ?').bind(userId).all();
  return new Set(results.map((row) => z.object({ survey: z.string() }).parse(row).survey));
}

/** False when this survey was answered before; the first answers stay. */
export async function addAnswers(db: SqlDatabase, userId: string, survey: string, answers: SurveyAnswers, now: number): Promise<boolean> {
  const done = await db
    .prepare('INSERT INTO survey_answers (user_id, survey, answers_json, answered_at) VALUES (?, ?, ?, ?) ON CONFLICT (user_id, survey) DO NOTHING')
    .bind(userId, survey, JSON.stringify(answers), now)
    .run();
  return done.meta.changes === 1;
}

export async function answersTo(db: SqlDatabase, survey: string): Promise<SurveyAnswers[]> {
  const { results } = await db.prepare('SELECT answers_json FROM survey_answers WHERE survey = ? ORDER BY answered_at').bind(survey).all();
  return results.map((row) => surveyAnswersSchema.shape.answers.parse(JSON.parse(z.object({ answers_json: z.string() }).parse(row).answers_json)));
}
