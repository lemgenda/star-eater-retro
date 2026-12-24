/**
 * How the player's weapons look: a colour each in Modern, a prepared effect
 * each in Futuristic. Looks only; damage, reach and hitboxes never depend on
 * them. An effect that looks like enemy fire is not offered: the player must
 * tell their own fire from the enemy's. The Santa ship has a fixed loadout of
 * its own that no other ship can use.
 */
import * as z from 'zod';
import { customColourSchema } from './ship-colours.ts';

export const PLAYER_WEAPONS = ['blaster', 'beam', 'ion'] as const;
export type PlayerWeapon = (typeof PLAYER_WEAPONS)[number];

/** The effects a player may choose; the first of each weapon is the default. */
export const WEAPON_EFFECTS = {
  blaster: ['bullet', 'flaming', 'alien'],
  beam: ['plasma', 'alien'],
  ion: ['void', 'ion', 'electric', 'fire', 'ice'],
} as const satisfies Record<PlayerWeapon, readonly [string, ...string[]]>;

/** A colour per weapon; null follows the decal colour. */
export const weaponColoursSchema = z.object({
  blaster: customColourSchema.nullable(),
  beam: customColourSchema.nullable(),
  ion: customColourSchema.nullable(),
});
export type WeaponColours = z.infer<typeof weaponColoursSchema>;

export const weaponEffectsSchema = z.object({
  blaster: z.enum(WEAPON_EFFECTS.blaster),
  beam: z.enum(WEAPON_EFFECTS.beam),
  ion: z.enum(WEAPON_EFFECTS.ion),
});
export type WeaponEffects = z.infer<typeof weaponEffectsSchema>;

export const DEFAULT_WEAPON_COLOURS: WeaponColours = { blaster: null, beam: null, ion: null };
export const DEFAULT_WEAPON_EFFECTS: WeaponEffects = {
  blaster: WEAPON_EFFECTS.blaster[0],
  beam: WEAPON_EFFECTS.beam[0],
  ion: WEAPON_EFFECTS.ion[0],
};

export type BlasterEffect = WeaponEffects['blaster'] | 'present';
export type BeamEffect = WeaponEffects['beam'] | 'xmas-red' | 'xmas-green';
export type IonEffect = WeaponEffects['ion'] | 'wreath';

/** One beam's look: its Modern colour (null keeps the weapon's own) and its Futuristic effect. */
interface BeamLook {
  readonly colour: string | null;
  readonly effect: BeamEffect;
}

/** What the weapons show at a moment. */
export interface DrawnWeapons {
  readonly blaster: { readonly colour: string | null; readonly effect: BlasterEffect };
  /** Two wing beams take these in turn from the left; a single beam takes one at random for each sweep. */
  readonly beams: readonly [BeamLook, ...BeamLook[]];
  readonly ion: { readonly colour: string | null; readonly effect: IonEffect };
}

/** The Santa ship's own fire: gold presents, a red and a green beam, and a wreath. */
export const SANTA_WEAPONS: DrawnWeapons = {
  blaster: { colour: '#f6bb28', effect: 'present' },
  beams: [{ colour: '#ff3b30', effect: 'xmas-red' }, { colour: '#3fc463', effect: 'xmas-green' }],
  ion: { colour: '#ffffff', effect: 'wreath' },
};
