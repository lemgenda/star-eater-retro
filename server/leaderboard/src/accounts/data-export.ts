/**
 * GDPR data export (design Section 11): every row about one account, as
 * JSON. Secrets and their hashes (password, session and link hashes, the
 * email hash) are left out; sessions appear under their public id.
 */
import type { SqlDatabase } from '../env.ts';
import { publicSessionId } from './sessions.ts';

const QUERIES = {
  account:
    'SELECT id, email, nickname, role, status, endless_unlocked, given_rank, nickname_changed_at, nick_token, created_at, updated_at FROM users WHERE id = ?',
  profile:
    'SELECT avatar_seed, country, locale, public, ship_base, ship_decal, visual_style, futuristic_design, modern_design, weapon_colours, weapon_effects, hangar_json, meta_json, save_tokens, load_tokens, revision, updated_at FROM profiles WHERE user_id = ?',
  consents: 'SELECT kind, version, granted_at FROM consents WHERE user_id = ? ORDER BY granted_at',
  saves: 'SELECT slot, format, game_ver, data_json, revision, saved_at FROM saves WHERE user_id = ? ORDER BY slot',
  stats: 'SELECT key, value FROM stats WHERE user_id = ? ORDER BY key',
  playSessions: 'SELECT started_at, active_s, ended_at FROM play_sessions WHERE user_id = ? ORDER BY started_at',
  dailyLogins: 'SELECT last_day, streak, best_streak FROM daily_logins WHERE user_id = ?',
  achievements: 'SELECT achievement, earned_at, showcased FROM user_achievements WHERE user_id = ? ORDER BY earned_at',
  bans: 'SELECT reason, created_at, expires_at, lifted_at FROM bans WHERE user_id = ? ORDER BY created_at',
  scores:
    'SELECT name, score, level, mode, bosses, duration_s, assist, continues, created_at, hidden FROM scores WHERE user_id = ? ORDER BY created_at',
  santaRuns:
    'SELECT season, presents, presents_at, lives, lives_day, level, game_ver, data_json, updated_at FROM santa_runs WHERE user_id = ? ORDER BY season',
  nicknameReservations: 'SELECT nickname, until FROM nickname_reservations WHERE user_id = ?',
} as const;

export type DataExport = Record<keyof typeof QUERIES | 'sessions', unknown> & { readonly exportedAt: number };

export async function exportAccount(db: SqlDatabase, userId: string, now: number): Promise<DataExport> {
  const entries = await Promise.all(
    Object.entries(QUERIES).map(async ([name, sql]) => [name, (await db.prepare(sql).bind(userId).all()).results] as const),
  );
  const sessions = (
    await db
      .prepare('SELECT id_hash, kind, user_agent, created_at, last_seen, expires_at FROM sessions WHERE user_id = ?')
      .bind(userId)
      .all()
  ).results.map(({ id_hash: idHash, ...rest }) => ({ id: typeof idHash === 'string' ? publicSessionId(idHash) : null, ...rest }));
  const data = Object.fromEntries(entries) as Record<keyof typeof QUERIES, unknown[]>;
  return { exportedAt: now, ...data, sessions };
}
