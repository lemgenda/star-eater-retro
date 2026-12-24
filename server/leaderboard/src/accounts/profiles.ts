/**
 * The owner's profile (design Section 9): read, edit, and the nickname
 * rules of decision 10 (one change per 30 days, the old nickname reserved
 * for its owner for 30 days).
 */
import * as z from 'zod';
import { COUNTRY_CODES } from '../../../../shared/countries.ts';
import {
  NICKNAME_CHANGE_INTERVAL_MS,
  NICKNAME_RESERVATION_MS,
  type ProfileUpdate,
} from '../../../../shared/accounts-contract.ts';
import { canonicalFuturisticShipDesign } from '../../../../shared/ship-designs.ts';
import type { SqlDatabase, SqlStatement } from '../env.ts';

const profileRowSchema = z.object({
  avatar_seed: z.number().int(),
  country: z.enum(COUNTRY_CODES).nullable(),
  locale: z.enum(['en', 'hr']).nullable(),
  public: z.number().int(),
  ship_base: z.string().nullable(),
  ship_decal: z.string().nullable(),
  visual_style: z.string().nullable(),
  futuristic_design: z.string().nullable(),
  modern_design: z.string().nullable(),
  weapon_colours: z.string().nullable(),
  weapon_effects: z.string().nullable(),
  created_at: z.number().int(),
  nickname_changed_at: z.number().int().nullable(),
});

export type ProfileRow = z.infer<typeof profileRowSchema>;

export async function getProfileRow(db: SqlDatabase, userId: string): Promise<ProfileRow | null> {
  const row = await db
    .prepare(
      'SELECT p.avatar_seed, p.country, p.locale, p.public, p.ship_base, p.ship_decal, p.visual_style, p.futuristic_design, p.modern_design, p.weapon_colours, p.weapon_effects, u.created_at, u.nickname_changed_at FROM users u JOIN profiles p ON p.user_id = u.id WHERE u.id = ?',
    )
    .bind(userId)
    .first();
  return row === null ? null : profileRowSchema.parse(row);
}

/** When the nickname may change next, or null when it may change now. */
export function nicknameChangeAt(changedAt: number | null, now: number): number | null {
  if (changedAt === null) return null;
  const next = changedAt + NICKNAME_CHANGE_INTERVAL_MS;
  return next > now ? next : null;
}

/**
 * One column per ship colour holds a palette id or a custom colour: a
 * custom colour, when given, wins; else the palette id; a custom colour
 * cleared alone resets the column. Undefined leaves the column as it is.
 */
function shipColumn(custom: string | null | undefined, id: string | null | undefined): string | null | undefined {
  if (custom !== undefined && custom !== null) return custom;
  return id !== undefined ? id : custom;
}

const jsonColumn = (value: object | null): string | null => (value === null ? null : JSON.stringify(value));

/** Apply a profile edit; a nickname change also reserves the old name. */
export async function updateProfile(
  db: SqlDatabase,
  userId: string,
  oldNickname: string,
  update: ProfileUpdate,
  now: number,
): Promise<void> {
  const statements: SqlStatement[] = [];
  const fields: [string, string | number | null][] = [];
  if (update.avatarSeed !== undefined) fields.push(['avatar_seed', update.avatarSeed]);
  if (update.country !== undefined) fields.push(['country', update.country]);
  if (update.locale !== undefined) fields.push(['locale', update.locale]);
  if (update.public !== undefined) fields.push(['public', update.public ? 1 : 0]);
  const base = shipColumn(update.shipBaseCustom, update.shipBase);
  const decal = shipColumn(update.shipDecalCustom, update.shipDecal);
  if (base !== undefined) fields.push(['ship_base', base]);
  if (decal !== undefined) fields.push(['ship_decal', decal]);
  if (update.visualStyle !== undefined) fields.push(['visual_style', update.visualStyle]);
  if (update.futuristicDesign !== undefined) fields.push(['futuristic_design', canonicalFuturisticShipDesign(update.futuristicDesign)]);
  if (update.modernDesign !== undefined) fields.push(['modern_design', update.modernDesign]);
  if (update.weaponColours !== undefined) fields.push(['weapon_colours', jsonColumn(update.weaponColours)]);
  if (update.weaponEffects !== undefined) fields.push(['weapon_effects', jsonColumn(update.weaponEffects)]);
  if (fields.length > 0) {
    const set = fields.map(([column]) => `${column} = ?`).join(', ');
    statements.push(
      db.prepare(`UPDATE profiles SET ${set}, updated_at = ? WHERE user_id = ?`).bind(...fields.map(([, v]) => v), now, userId),
    );
  }
  if (update.nickname !== undefined && update.nickname !== oldNickname) {
    statements.push(
      db.prepare('DELETE FROM nickname_reservations WHERE nickname = ? AND user_id = ?').bind(update.nickname, userId),
      db
        .prepare('INSERT OR REPLACE INTO nickname_reservations (nickname, user_id, until) VALUES (?, ?, ?)')
        .bind(oldNickname, userId, now + NICKNAME_RESERVATION_MS),
      db
        .prepare('UPDATE users SET nickname = ?, nickname_changed_at = ?, updated_at = ? WHERE id = ?')
        .bind(update.nickname, now, now, userId),
    );
  }
  if (statements.length > 0) await db.batch(statements);
}
