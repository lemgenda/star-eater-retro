/**
 * GDPR data export (design Section 11): every row about one account, as
 * JSON. Secrets and their hashes (password, session and link hashes, the
 * email hash) are left out; sessions appear under their public id.
 */
import * as z from 'zod';
import type { Deps, PilotStudio } from '../env.ts';
import { publicSessionId } from './sessions.ts';

const QUERIES = {
  account:
    'SELECT id, email, nickname, role, tester_since, uploads_url, status, endless_unlocked, given_rank, nickname_changed_at, nick_token, created_at, updated_at FROM users WHERE id = ?',
  profile:
    'SELECT avatar_seed, country, locale, public, age_group, gender, show_about, portrait_about, ship_base, ship_decal, visual_style, futuristic_design, modern_design, weapon_colours, weapon_effects, hangar_json, meta_json, save_tokens, load_tokens, pilot_tokens, revision, updated_at FROM profiles WHERE user_id = ?',
  consents: 'SELECT kind, version, granted_at FROM consents WHERE user_id = ? ORDER BY granted_at',
  saves: 'SELECT slot, format, game_ver, data_json, revision, saved_at FROM saves WHERE user_id = ? ORDER BY slot',
  stats: 'SELECT key, value FROM stats WHERE user_id = ? ORDER BY key',
  playSessions: 'SELECT started_at, active_s, ended_at FROM play_sessions WHERE user_id = ? ORDER BY started_at',
  dailyLogins: 'SELECT last_day, streak, best_streak FROM daily_logins WHERE user_id = ?',
  achievements: 'SELECT achievement, earned_at, showcased FROM user_achievements WHERE user_id = ? ORDER BY earned_at',
  bans: 'SELECT reason, created_at, expires_at, lifted_at FROM bans WHERE user_id = ? ORDER BY created_at',
  scores:
    'SELECT name, score, level, mode, bosses, duration_s, assist, continues, created_at, hidden, newcomer FROM scores WHERE user_id = ? ORDER BY created_at',
  santaRuns:
    'SELECT season, presents, presents_at, lives, lives_day, level, game_ver, data_json, updated_at FROM santa_runs WHERE user_id = ? ORDER BY season',
  pilot: 'SELECT words, day, made FROM pilots WHERE user_id = ?',
  betaApplication:
    'SELECT email, nickname, age_group, gender, answers_json, status, consent_version, created_at, confirmed_at, decided_at FROM beta_applications WHERE email_hash = (SELECT email_hash FROM users WHERE id = ?)',
  testerReports: 'SELECT kind, text, place_json, status, created_at FROM tester_reports WHERE user_id = ? ORDER BY created_at',
  surveyAnswers: 'SELECT survey, answers_json, answered_at FROM survey_answers WHERE user_id = ? ORDER BY answered_at',
  surveyReminders: 'SELECT survey, due_at, mailed_at FROM survey_reminders WHERE user_id = ? ORDER BY due_at',
  nicknameReservations: 'SELECT nickname, until FROM nickname_reservations WHERE user_id = ?',
  directMessages: 'SELECT kind, title_en, body_en, title_hr, body_hr, pinned, created_at FROM messages WHERE recipient_id = ? ORDER BY created_at',
  messageReads: 'SELECT message_id, read_at FROM message_reads WHERE user_id = ? ORDER BY read_at',
} as const;

const pictureRowSchema = z.object({ style: z.string(), picture_id: z.string(), created_at: z.number() });

/** The portraits themselves, each as a `data:` address that a browser opens. */
async function portraitsOf(studio: PilotStudio | null, userId: string, rows: Record<string, unknown>[]): Promise<unknown[]> {
  return Promise.all(
    rows.map(async (raw) => {
      const row = pictureRowSchema.parse(raw);
      const picture = (await studio?.read(userId, row.picture_id)) ?? null;
      const image = picture === null ? null : `data:image/webp;base64,${btoa(Array.from(new Uint8Array(picture), (b) => String.fromCharCode(b)).join(''))}`;
      return { style: row.style, created_at: row.created_at, image };
    }),
  );
}

export type DataExport = Record<keyof typeof QUERIES | 'sessions' | 'portraits', unknown> & { readonly exportedAt: number };

export async function exportAccount({ db, studio }: Pick<Deps, 'db' | 'studio'>, userId: string, now: number): Promise<DataExport> {
  const entries = await Promise.all(
    Object.entries(QUERIES).map(async ([name, sql]) => [name, (await db.prepare(sql).bind(userId).all()).results] as const),
  );
  const sessions = (
    await db
      .prepare('SELECT id_hash, kind, user_agent, created_at, last_seen, expires_at FROM sessions WHERE user_id = ?')
      .bind(userId)
      .all()
  ).results.map(({ id_hash: idHash, ...rest }) => ({ id: typeof idHash === 'string' ? publicSessionId(idHash) : null, ...rest }));
  const pictures = await db.prepare('SELECT style, picture_id, created_at FROM pilot_pictures WHERE user_id = ? ORDER BY style').bind(userId).all();
  const portraits = await portraitsOf(studio, userId, pictures.results);
  const data = Object.fromEntries(entries) as Record<keyof typeof QUERIES, unknown[]>;
  return { exportedAt: now, ...data, sessions, portraits };
}
