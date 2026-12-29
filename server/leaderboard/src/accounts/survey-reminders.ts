/** One email, three days after a survey became due, to testers who have not answered it. */
import * as z from 'zod';
import { LOCALES, type Locale } from '../../../../shared/locales.ts';
import { SURVEYS } from '../../../../shared/tester-contract.ts';
import type { SqlDatabase } from '../env.ts';
import { log } from '../services/log.ts';
import { EmailSendError, type EmailMessage, type EmailSender } from './email.ts';
import { DAY_MS } from '../../../../shared/durations.ts';

export const SURVEY_REMIND_MS = 3 * DAY_MS;

const TEXT: Readonly<Record<Locale, { readonly subject: string; readonly body: string }>> = {
  en: {
    subject: 'Two minutes for Star Eater Retro?',
    body: 'Hello {name},\n\na short survey for beta testers waits for you on the start screen of the game. It takes about two minutes:',
  },
  hr: {
    subject: 'Dvije minute za Star Eater Retro?',
    body: 'Bok, {name}!\n\nNa početnom zaslonu igre čeka te kratka anketa za beta testere. Traje oko dvije minute:',
  },
};

function surveyEmail(to: string, locale: Locale, nickname: string, appUrl: string): EmailMessage {
  const { subject, body } = TEXT[locale];
  return { to, subject, text: `${body.replace('{name}', nickname)}\n\n${appUrl}\n` };
}

const rowSchema = z.object({ user_id: z.string(), survey: z.string(), email: z.string(), nickname: z.string(), locale: z.enum(LOCALES).nullable() });

/** Note what became due since yesterday. */
async function noteDue(db: SqlDatabase, now: number): Promise<void> {
  for (const survey of SURVEYS) {
    await db
      .prepare(
        `INSERT INTO survey_reminders (user_id, survey, due_at)
         SELECT u.id, ?, ? FROM users u JOIN play_sessions p ON p.user_id = u.id AND p.started_at >= u.tester_since
         WHERE u.tester_since IS NOT NULL AND u.role = 'player' AND u.status = 'active'
         GROUP BY u.id HAVING SUM(p.active_s) >= ?
         ON CONFLICT (user_id, survey) DO NOTHING`,
      )
      .bind(survey.id, now, survey.hours * 3600)
      .run();
  }
}

/** The daily job; returns how many emails went out. */
export async function remindOfSurveys(db: SqlDatabase, email: EmailSender, appUrl: string, now: number): Promise<number> {
  await noteDue(db, now);
  const { results } = await db
    .prepare(
      `SELECT r.user_id, r.survey, u.email, u.nickname, p.locale FROM survey_reminders r
       JOIN users u ON u.id = r.user_id LEFT JOIN profiles p ON p.user_id = u.id
       WHERE r.mailed_at IS NULL AND r.due_at <= ? AND u.tester_since IS NOT NULL AND u.status = 'active' AND u.nickname IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM survey_answers a WHERE a.user_id = r.user_id AND a.survey = r.survey)`,
    )
    .bind(now - SURVEY_REMIND_MS)
    .all();
  let sent = 0;
  for (const row of results.map((raw) => rowSchema.parse(raw))) {
    try {
      await email.send(surveyEmail(row.email, row.locale ?? 'en', row.nickname, appUrl));
      await db.prepare('UPDATE survey_reminders SET mailed_at = ? WHERE user_id = ? AND survey = ?').bind(now, row.user_id, row.survey).run();
      sent++;
    } catch (error) {
      if (!(error instanceof EmailSendError)) throw error;
      // Tomorrow's run tries again.
      log('warning', 'surveys.reminderFailed', { survey: row.survey, error: error.message });
    }
  }
  return sent;
}
