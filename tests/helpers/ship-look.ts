import { DEFAULT_WEAPON_COLOURS, DEFAULT_WEAPON_EFFECTS } from '../../shared/weapon-loadout.ts';

/** The weapon look of a player who chose nothing. */
export const STANDARD_WEAPONS = { weaponColours: DEFAULT_WEAPON_COLOURS, weaponEffects: DEFAULT_WEAPON_EFFECTS } as const;
