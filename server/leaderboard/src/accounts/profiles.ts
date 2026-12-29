/**
 * The owner's profile (design Section 9): read and edit. An old nickname
 * stays reserved for its owner for 30 days (decision 10); what a change
 * costs is in nick-token.ts.
 */
import * as z from 'zod';
import { COUNTRY_CODES } from '../../../../shared/countries.ts';
import {
  NICKNAME_RESERVATION_MS,
  type ProfileUpdate,
} from '../../../../shared/accounts-contract.ts';
import { AGE_GROUPS, GENDERS } from '../../../../shared/player-about.ts';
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
  age_group: z.enum(AGE_GROUPS).nullable(),
  gender: z.enum(GENDERS).exclude(['unsaid']).nullable(),
  show_about: z.number().int(),
  portrait_about: z.number().int(),
  created_at: z.number().int(),
  nickname_changed_at: z.number().int().nullable(),
  nick_token: z.number().int(),
  save_tokens: z.number().int(),
  load_tokens: z.number().int(),
  pilot_tokens: z.number().int(),
});

export type ProfileRow = z.infer<typeof profileRowSchema>;

export async function getProfileRow(db: SqlDatabase, userId: string): Promise<ProfileRow | null> {
  const row = await db
    .prepare(
      'SELECT p.avatar_seed, p.country, p.locale, p.public, p.ship_base, p.ship_decal, p.visual_style, p.futuristic_design, p.modern_design, p.weapon_colours, p.weapon_effects, p.age_group, p.gender, p.show_about, p.portrait_about, p.save_tokens, p.load_tokens, p.pilot_tokens, u.created_at, u.nickname_changed_at, u.nick_token FROM users u JOIN profiles p ON p.user_id = u.id WHERE u.id = ?',
    )
    .bind(userId)
    .first();
  return row === null ? null : profileRowSchema.parse(row);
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

/** Apply a profile edit; for a changed nickname (`renameForToken`) it reserves the old one. */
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
  if (update.ageGroup !== undefined) fields.push(['age_group', update.ageGroup]);
  if (update.gender !== undefined) fields.push(['gender', update.gender]);
  if (update.showAbout !== undefined) fields.push(['show_about', update.showAbout ? 1 : 0]);
  if (update.portraitAbout !== undefined) fields.push(['portrait_about', update.portraitAbout ? 1 : 0]);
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
    );
  }
  if (statements.length > 0) await db.batch(statements);
}
