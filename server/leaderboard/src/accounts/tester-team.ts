/** The beta team as the admins see it: how much and how well each tester plays, beside what they said. */
import * as z from 'zod';
import { ACHIEVEMENTS } from '../../../../shared/stats-contract.ts';
import { TEST_SHIP_COUNTS, TEST_SHIP_FAMILY, TEST_SHIPS, testShipKey, type TestShipCount } from '../../../../shared/test-ships.ts';
import { skillOf, testerTeamSchema, type TesterTeam } from '../../../../shared/tester-contract.ts';
import type { SqlDatabase } from '../env.ts';
import { countOf } from '../services/rows.ts';

const TEAM_MAX = 200;

const rowSchema = z.object({
  id: z.string(),
  uploads: z.string().nullable(),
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

const TEAM = `SELECT u.id, u.uploads_url AS uploads, u.nickname, u.tester_since AS since,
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

const SHIPS = `SELECT s.user_id AS id, s.key, s.value FROM stats s JOIN users u ON u.id = s.user_id
  WHERE u.tester_since IS NOT NULL AND s.key >= '${TEST_SHIP_FAMILY}.' AND s.key < '${TEST_SHIP_FAMILY}/'`;

const shipRowSchema = z.object({ id: z.string(), key: z.string(), value: z.number().int() });

/** What each tester did with each ship. */
async function shipsFlown(db: SqlDatabase): Promise<(id: string) => TesterTeam['testers'][number]['ships']> {
  const { results } = await db.prepare(SHIPS).all();
  const sums = new Map(results.map((raw) => shipRowSchema.parse(raw)).map(({ id, key, value }) => [`${id} ${key}`, value]));
  const sum = (id: string, level: number, count: TestShipCount): number => sums.get(`${id} ${testShipKey(level, count)}`) ?? 0;
  return (id) =>
    TEST_SHIPS.filter((level) => TEST_SHIP_COUNTS.some((count) => sum(id, level, count) > 0)).map((level) => ({
      level,
      runs: sum(id, level, 'runs'),
      playedS: sum(id, level, 'playedS'),
      levels: sum(id, level, 'levels'),
      bosses: sum(id, level, 'bosses'),
      losses: sum(id, level, 'losses'),
    }));
}

export async function testerTeam(db: SqlDatabase): Promise<TesterTeam> {
  const { results } = await db.prepare(TEAM).bind(TEAM_MAX).all();
  const shipsOf = await shipsFlown(db);
  const testers = results.map((raw) => rowSchema.parse(raw)).map(({ form, level, ...rest }) => ({ ...rest, skill: skillOf(form, level), ships: shipsOf(rest.id) }));
  return testerTeamSchema.parse({ testers });
}

/** Set the folder for the pictures of a tester; false when the account is no tester. */
export async function setUploads(db: SqlDatabase, userId: string, url: string | null, now: number): Promise<boolean> {
  const done = await db
    .prepare("UPDATE users SET uploads_url = ?, updated_at = ? WHERE id = ? AND tester_since IS NOT NULL AND role = 'player' AND status = 'active'")
    .bind(url, now, userId)
    .run();
  return done.meta.changes === 1;
}

/**
 * End the test: testers are players again and keep their rank and the badge,
 * reports and answers stay without a name, and the applications of the testers
 * and their counts by ship go. Tells how many testers there were.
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
    db.prepare(`DELETE FROM stats WHERE key >= '${TEST_SHIP_FAMILY}.' AND key < '${TEST_SHIP_FAMILY}/'`),
    db.prepare("DELETE FROM beta_applications WHERE status = 'accepted'"),
    db.prepare('UPDATE users SET tester_since = NULL, tester_notice = 0, uploads_url = NULL, updated_at = ? WHERE tester_since IS NOT NULL').bind(now),
  ]);
  return testers;
}
