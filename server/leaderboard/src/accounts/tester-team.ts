/** The beta team as the admins see it: how much and how well each tester plays, beside what they said. */
import * as z from 'zod';
import { ACHIEVEMENTS } from '../../../../shared/stats-contract.ts';
import { skillOf, testerTeamSchema, type TesterTeam } from '../../../../shared/tester-contract.ts';
import type { SqlDatabase } from '../env.ts';
import { countOf } from '../services/rows.ts';

const TEAM_MAX = 200;

const rowSchema = z.object({
  nickname: z.string().nullable(),
  since: z.number(),
  playedS: z.number(),
  shots: z.number(),
  hits: z.number(),
  bestLevel: z.number(),
  surveys: z.number(),
  reports: z.number(),
  form: z.number().nullable(),
  level: z.number().nullable(),
  claimed: z.number().nullable(),
});

const stat = (key: string): string => `COALESCE((SELECT value FROM stats WHERE user_id = u.id AND key = '${key}'), 0)`;

const TEAM = `SELECT u.nickname, u.tester_since AS since,
  COALESCE((SELECT SUM(active_s) FROM play_sessions WHERE user_id = u.id AND started_at >= u.tester_since), 0) AS playedS,
  ${stat('shots.starBlaster')} AS shots,
  ${stat('hits.starBlaster')} AS hits,
  COALESCE((SELECT json_extract(meta_json, '$.bestLevel') FROM profiles WHERE user_id = u.id), 0) AS bestLevel,
  (SELECT COUNT(*) FROM survey_answers WHERE user_id = u.id) AS surveys,
  (SELECT COUNT(*) FROM tester_reports WHERE user_id = u.id) AS reports,
  json_extract(s.data_json, '$.form') AS form,
  json_extract(s.data_json, '$.level') AS level,
  (SELECT json_extract(answers_json, '$.skill') FROM beta_applications WHERE email_hash = u.email_hash) AS claimed
  FROM users u LEFT JOIN saves s ON s.user_id = u.id AND s.slot = 'auto-endless'
  WHERE u.tester_since IS NOT NULL AND u.role = 'player' AND u.status = 'active'
  ORDER BY playedS DESC, u.nickname LIMIT ?`;

export async function testerTeam(db: SqlDatabase): Promise<TesterTeam> {
  const { results } = await db.prepare(TEAM).bind(TEAM_MAX).all();
  const testers = results.map((raw) => rowSchema.parse(raw)).map(({ form, level, ...rest }) => ({ ...rest, skill: skillOf(form, level) }));
  return testerTeamSchema.parse({ testers });
}

/**
 * End the test: testers are players again and keep their rank and the badge,
 * reports and answers stay without a name, and the applications of the testers
 * go. Tells how many testers there were.
 */
export async function endTest(db: SqlDatabase, now: number): Promise<number> {
  const badges = ACHIEVEMENTS.filter(({ condition }) => condition.type === 'tester');
  const testers = countOf(await db.prepare('SELECT COUNT(*) AS n FROM users WHERE tester_since IS NOT NULL').first());
  await db.batch([
    // A badge is given when the player looks at the statistics; who has not looked yet gets it now.
    ...badges.map(({ id }) =>
      db
        .prepare("INSERT OR IGNORE INTO user_achievements (user_id, achievement, earned_at) SELECT id, ?, ? FROM users WHERE tester_since IS NOT NULL AND status = 'active'")
        .bind(id, now),
    ),
    db.prepare('UPDATE tester_reports SET user_id = NULL'),
    db.prepare('UPDATE survey_answers SET user_id = NULL'),
    db.prepare('DELETE FROM survey_reminders'),
    db.prepare("DELETE FROM beta_applications WHERE status = 'accepted'"),
    db.prepare('UPDATE users SET tester_since = NULL, tester_notice = 0, updated_at = ? WHERE tester_since IS NOT NULL').bind(now),
  ]);
  return testers;
}
