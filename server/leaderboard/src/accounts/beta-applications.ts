/** Rows of the beta applications: apply, confirm, withdraw, list, decide and forget. */
import * as z from 'zod';
import {
  BETA_CONFIRM_MS,
  BETA_CONSENT_VERSION,
  BETA_LIST_MAX,
  BETA_LISTS,
  BETA_REJECTED_KEEP_MS,
  BETA_STATUSES,
  BETA_WAITING_KEEP_MS,
  betaApplySchema,
  type BetaApplication,
  type BetaList,
} from '../../../../shared/beta-contract.ts';
import { AGE_GROUPS, GENDERS } from '../../../../shared/player-about.ts';
import type { SqlDatabase } from '../env.ts';
import { countOf } from '../services/rows.ts';
import { newSecret, sha256Hex } from './secrets.ts';

/** The answers without the columns of their own and without the confirmations. */
const answersSchema = betaApplySchema.omit({
  email: true,
  nickname: true,
  ageGroup: true,
  gender: true,
  age18: true,
  consent: true,
  recordings: true,
  privacy: true,
});

const rowSchema = z.object({
  id: z.string(),
  email_hash: z.string(),
  email: z.string(),
  nickname: z.string(),
  age_group: z.enum(AGE_GROUPS),
  gender: z.enum(GENDERS).nullable(),
  answers_json: z.string().transform((text) => answersSchema.parse(JSON.parse(text))),
  status: z.enum(BETA_STATUSES),
  created_at: z.number().int(),
  confirmed_at: z.number().int().nullable(),
  decided_at: z.number().int().nullable(),
  mailed_at: z.number().int().nullable(),
});
export type BetaApplicationRow = z.infer<typeof rowSchema>;

const COLUMNS =
  'id, email_hash, email, nickname, age_group, gender, answers_json, status, created_at, confirmed_at, decided_at, mailed_at';

async function one(db: SqlDatabase, where: string, value: string): Promise<BetaApplicationRow | null> {
  const row = await db.prepare(`SELECT ${COLUMNS} FROM beta_applications WHERE ${where} = ?`).bind(value).first();
  return row === null ? null : rowSchema.parse(row);
}

export const findApplication = (db: SqlDatabase, id: string): Promise<BetaApplicationRow | null> => one(db, 'id', id);
export const findApplicationByEmail = (db: SqlDatabase, emailHash: string): Promise<BetaApplicationRow | null> =>
  one(db, 'email_hash', emailHash);

/** The application behind a link; an unconfirmed one only while its day lasts. */
export async function findApplicationByToken(db: SqlDatabase, secret: string, now: number): Promise<BetaApplicationRow | null> {
  const row = await one(db, 'token_hash', await sha256Hex(secret));
  return row?.status === 'unconfirmed' && row.created_at + BETA_CONFIRM_MS <= now ? null : row;
}

/** Keep an application until its link is opened; a newer one takes the place of one nobody confirmed. */
export async function addApplication(db: SqlDatabase, id: string, emailHash: string, a: BetaApplication, now: number): Promise<string> {
  const secret = newSecret();
  await db.batch([
    db.prepare("DELETE FROM beta_applications WHERE email_hash = ? AND status = 'unconfirmed'").bind(emailHash),
    db
      .prepare(
        'INSERT INTO beta_applications (id, email_hash, email, nickname, age_group, gender, answers_json, token_hash, consent_version, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(id, emailHash, a.email, a.nickname, a.ageGroup, a.gender, JSON.stringify(answersSchema.parse(a)), await sha256Hex(secret), BETA_CONSENT_VERSION, now),
  ]);
  return secret;
}

export async function confirmApplication(db: SqlDatabase, id: string, nickname: string, now: number): Promise<void> {
  await db
    .prepare("UPDATE beta_applications SET status = 'new', nickname = ?, confirmed_at = ? WHERE id = ? AND status = 'unconfirmed'")
    .bind(nickname, now, id)
    .run();
}

/** Delete an application; a tester who withdraws is a player again and keeps the account. */
export async function removeApplication(db: SqlDatabase, row: BetaApplicationRow, now: number): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM beta_applications WHERE id = ?').bind(row.id),
    db
      .prepare('UPDATE users SET tester_since = NULL, tester_notice = 0, uploads_url = NULL, updated_at = ? WHERE email_hash = ? AND tester_since IS NOT NULL')
      .bind(now, row.email_hash),
  ]);
}

export async function countApplications(db: SqlDatabase): Promise<Record<BetaList, number>> {
  const counts = { new: 0, waiting: 0, accepted: 0, rejected: 0 };
  for (const list of BETA_LISTS) {
    counts[list] = countOf(await db.prepare('SELECT COUNT(*) AS n FROM beta_applications WHERE status = ?').bind(list).first());
  }
  return counts;
}

export async function listApplications(db: SqlDatabase, list: BetaList): Promise<BetaApplicationRow[]> {
  const { results } = await db
    .prepare(`SELECT ${COLUMNS} FROM beta_applications WHERE status = ? ORDER BY confirmed_at, id LIMIT ?`)
    .bind(list, BETA_LIST_MAX)
    .all();
  return results.map((row) => rowSchema.parse(row));
}

/** Decide once: false when somebody else decided first. */
export async function decide(db: SqlDatabase, id: string, status: 'waiting' | 'accepted' | 'rejected', now: number): Promise<boolean> {
  const done = await db
    .prepare("UPDATE beta_applications SET status = ?, decided_at = ? WHERE id = ? AND status IN ('new', 'waiting') AND status != ?")
    .bind(status, now, id, status)
    .run();
  return done.meta.changes === 1;
}

/** A new secret for the link that withdraws; earlier links stop working. */
export async function renewToken(db: SqlDatabase, id: string): Promise<string> {
  const secret = newSecret();
  await db.prepare('UPDATE beta_applications SET token_hash = ? WHERE id = ?').bind(await sha256Hex(secret), id).run();
  return secret;
}

export async function markMailed(db: SqlDatabase, id: string, now: number): Promise<void> {
  await db.prepare('UPDATE beta_applications SET mailed_at = ? WHERE id = ?').bind(now, id).run();
}

/** Make an account a tester with at least the rank of Ace; `notice` tells the player in the game. */
export async function makeTester(db: SqlDatabase, userId: string, notice: boolean, now: number): Promise<void> {
  await db
    .prepare(
      'UPDATE users SET tester_since = ?, tester_notice = ?, test_ships = 0, uploads_url = NULL, updated_at = ?, ' +
        "given_rank = CASE WHEN given_rank = 'pilot' OR (given_rank IS NULL AND endless_unlocked = 0) THEN 'ace' ELSE given_rank END WHERE id = ?",
    )
    .bind(now, notice ? 1 : 0, now, userId)
    .run();
}

/** Forget what the privacy notice says goes: returns how many applications went. */
export async function forgetApplications(db: SqlDatabase, now: number): Promise<number> {
  const gone = await db
    .prepare(
      "DELETE FROM beta_applications WHERE (status = 'unconfirmed' AND created_at <= ?) OR (status = 'rejected' AND decided_at <= ?) OR (status IN ('new', 'waiting') AND confirmed_at <= ?)",
    )
    .bind(now - BETA_CONFIRM_MS, now - BETA_REJECTED_KEEP_MS, now - BETA_WAITING_KEEP_MS)
    .run();
  return gone.meta.changes;
}
