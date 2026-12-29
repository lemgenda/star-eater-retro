/** The stored pilots: the words of each, its pictures, the player's place in the studio and the day's neurons. */
import * as z from 'zod';
import { PILOTS_PER_DAY, PORTRAIT_WAIT_MS } from '../../../../shared/pilot-contract.ts';
import { VISUAL_STYLE_IDS, type VisualStyleId } from '../../../../shared/visual-styles.ts';
import type { SqlDatabase } from '../env.ts';
import { DAY_MS } from '../../../../shared/durations.ts';

/** Workers AI gives the account this many neurons a day for free; the owner allows not one more. */
export const NEURONS_PER_DAY = 10_000;
/** What one picture costs, measured on the live site (2026-12-27: 1,560 for nine). */
export const NEURONS_PER_PICTURE = 173;

const pilotRowSchema = z.object({
  pilot_id: z.string().nullable(),
  words: z.string().nullable(),
  day: z.number().int(),
  made: z.number().int(),
});
const pictureRowSchema = z.object({ style: z.string(), picture_id: z.string() });

export interface Pilot {
  readonly id: string;
  readonly words: string;
}

export interface PilotRecord {
  readonly pilot: Pilot | null;
  readonly left: number;
  readonly pictures: Partial<Record<VisualStyleId, string>>;
}

const dayOf = (now: number): number => Math.floor(now / DAY_MS);

export const secondsToNextDay = (now: number): number => Math.ceil(((dayOf(now) + 1) * DAY_MS - now) / 1000);

export async function getPilot(db: SqlDatabase, userId: string, now: number): Promise<PilotRecord> {
  const raw = await db.prepare('SELECT pilot_id, words, day, made FROM pilots WHERE user_id = ?').bind(userId).first();
  if (raw === null) return { pilot: null, left: PILOTS_PER_DAY, pictures: {} };
  const row = pilotRowSchema.parse(raw);
  const { results } = await db
    .prepare('SELECT style, picture_id FROM pilot_pictures WHERE user_id = ? AND pilot_id = ?')
    .bind(userId, row.pilot_id)
    .all();
  const rows = results.map((r) => pictureRowSchema.parse(r));
  const pictures: Partial<Record<VisualStyleId, string>> = {};
  for (const style of VISUAL_STYLE_IDS) {
    const picture = rows.find((r) => r.style === style);
    if (picture !== undefined) pictures[style] = picture.picture_id;
  }
  return {
    pilot: row.pilot_id === null || row.words === null ? null : { id: row.pilot_id, words: row.words },
    left: Math.max(0, PILOTS_PER_DAY - (row.day === dayOf(now) ? row.made : 0)),
    pictures,
  };
}

/** Take the player's one place in the studio. The answer names the claim; null while a picture is being made. */
export async function claimStudio(db: SqlDatabase, userId: string, now: number): Promise<number | null> {
  const claim = now + PORTRAIT_WAIT_MS;
  const taken = await db
    .prepare(
      'INSERT INTO pilots (user_id, busy_until) VALUES (?, ?) ' +
        'ON CONFLICT (user_id) DO UPDATE SET busy_until = excluded.busy_until WHERE pilots.busy_until <= ?',
    )
    .bind(userId, claim, now)
    .run();
  return taken.meta.changes === 1 ? claim : null;
}

export async function leaveStudio(db: SqlDatabase, userId: string, claim: number): Promise<void> {
  await db.prepare('UPDATE pilots SET busy_until = 0 WHERE user_id = ? AND busy_until = ?').bind(userId, claim).run();
}

/** Whether the day's free neurons still pay for a picture. */
export async function neuronsLeft(db: SqlDatabase, now: number): Promise<boolean> {
  const row = await db.prepare('SELECT neurons FROM portrait_days WHERE day = ?').bind(dayOf(now)).first();
  const spent = row === null ? 0 : z.object({ neurons: z.number() }).parse(row).neurons;
  return spent + NEURONS_PER_PICTURE <= NEURONS_PER_DAY;
}

/** Take a picture's cost off the day before it is asked for; false when too little is left. It is not given back. */
export async function spendNeurons(db: SqlDatabase, now: number): Promise<boolean> {
  const spent = await db
    .prepare(
      'INSERT INTO portrait_days (day, neurons) VALUES (?, ?) ' +
        'ON CONFLICT (day) DO UPDATE SET neurons = neurons + excluded.neurons WHERE neurons + excluded.neurons <= ?',
    )
    .bind(dayOf(now), NEURONS_PER_PICTURE, NEURONS_PER_DAY)
    .run();
  return spent.meta.changes === 1;
}

/**
 * Put a new pilot in the place of the old one, count it and take its token,
 * all or nothing: a picture that failed never comes this far and costs none.
 * False when the claim has run out, or the account or its token is gone.
 */
export async function storePilot(db: SqlDatabase, userId: string, claim: number, pilot: Pilot, now: number): Promise<boolean> {
  const day = dayOf(now);
  const [stored] = await db.batch([
    db
      .prepare(
        'UPDATE pilots SET pilot_id = ?, words = ?, made = CASE WHEN day = ? THEN made + 1 ELSE 1 END, day = ? ' +
          'WHERE user_id = ? AND busy_until = ? AND EXISTS (SELECT 1 FROM profiles WHERE user_id = pilots.user_id AND pilot_tokens > 0)',
      )
      .bind(pilot.id, pilot.words, day, day, userId, claim),
    db
      .prepare('UPDATE profiles SET pilot_tokens = pilot_tokens - 1 WHERE user_id = ? AND EXISTS (SELECT 1 FROM pilots WHERE user_id = profiles.user_id AND pilot_id = ?)')
      .bind(userId, pilot.id),
  ]);
  return stored?.meta.changes === 1;
}

/** File a picture under its pilot, while the claim still holds. */
export async function storePicture(
  db: SqlDatabase,
  userId: string,
  claim: number,
  picture: { readonly id: string; readonly style: VisualStyleId; readonly pilotId: string },
  now: number,
): Promise<boolean> {
  const stored = await db
    .prepare(
      'INSERT OR REPLACE INTO pilot_pictures (user_id, style, pilot_id, picture_id, created_at) ' +
        'SELECT user_id, ?, pilot_id, ?, ? FROM pilots WHERE user_id = ? AND pilot_id = ? AND busy_until = ?',
    )
    .bind(picture.style, picture.id, now, userId, picture.pilotId, claim)
    .run();
  return stored.meta.changes > 0;
}

/** Whether the picture belongs to the player. */
export async function ownsPicture(db: SqlDatabase, userId: string, pictureId: string): Promise<boolean> {
  return (await db.prepare('SELECT 1 AS one FROM pilot_pictures WHERE user_id = ? AND picture_id = ?').bind(userId, pictureId).first()) !== null;
}

/** Drop the counts of past days; returns how many went. */
export async function forgetPortraitDays(db: SqlDatabase, now: number): Promise<number> {
  return (await db.prepare('DELETE FROM portrait_days WHERE day < ?').bind(dayOf(now)).run()).meta.changes;
}
