import { DEFAULT_MODERN_SHIP_DESIGN } from '../../shared/ship-designs.ts';
import { DEFAULT_WEAPON_COLOURS, DEFAULT_WEAPON_EFFECTS } from '../../shared/weapon-loadout.ts';

/** The Modern ship and the weapon look of a player who chose nothing. */
export const STANDARD_WEAPONS = { modernDesign: DEFAULT_MODERN_SHIP_DESIGN, weaponColours: DEFAULT_WEAPON_COLOURS, weaponEffects: DEFAULT_WEAPON_EFFECTS } as const;
