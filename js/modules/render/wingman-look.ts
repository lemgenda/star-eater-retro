/** How the wingmen of Survival look: one colour, one ship and one set of weapon effects for each role. */
import { DEFAULT_WEAPON_COLOURS, DEFAULT_WEAPON_EFFECTS, type DrawnWeapons } from '../../../shared/weapon-loadout.ts';
import type { ModernShipDesign } from '../../../shared/ship-designs.ts';
import type { ShipLook } from '../accounts/ship-look.ts';
import type { WingmanRole } from '../config/wingmen-schema.ts';
import type { PlayerShot, WingmanState, World } from '../world/types.ts';
import { COLLECTABLE_COLORS } from './collectable-painter.ts';

/** Length of a wingman in ships of the player: a little smaller, so nobody takes one for their own ship. */
export const WINGMAN_SCALE = 0.78;

const SHIPS: Readonly<Record<WingmanRole, ModernShipDesign>> = { berserker: 'interceptor', sentinel: 'battlestar', pirate: 'scout' };
const TRIM = '#f4f4ff';

/** A role has the colour of the pickup that calls it. */
export const wingmanColour = (role: WingmanRole): string => COLLECTABLE_COLORS[`${role}Support`];

/** The ship of a role in Modern and Retro. */
export const wingmanLook = (role: WingmanRole): ShipLook => ({
  hull: wingmanColour(role),
  decal: TRIM,
  futuristicDesign: 'hunter',
  modernDesign: SHIPS[role],
  weaponColours: DEFAULT_WEAPON_COLOURS,
  weaponEffects: DEFAULT_WEAPON_EFFECTS,
});

/** The prepared picture of a role in Futuristic. */
export const wingmanSprite = (role: WingmanRole): string => `wingman-${role}`;

export function wingmanWeapons(role: WingmanRole): DrawnWeapons {
  const colour = wingmanColour(role);
  const { blaster, beam, ion } = DEFAULT_WEAPON_EFFECTS;
  return { blaster: { colour, effect: blaster }, beams: [{ colour, effect: beam }], ion: { colour, effect: ion } };
}

/** What a shot looks like: that of its wingman, or else `own`. */
export function blasterOf(world: World, shot: PlayerShot, own: DrawnWeapons): DrawnWeapons['blaster'] {
  const wingman = shot.wingman === undefined ? undefined : world.wingmen.find((w) => w.id === shot.wingman);
  return (wingman === undefined ? own : wingmanWeapons(wingman.role)).blaster;
}

/** The lasers that burn now, each with the role that fires it. */
export const wingmanLasers = (world: World): { readonly role: WingmanRole; readonly segment: NonNullable<WingmanState['laser']> }[] =>
  world.wingmen.flatMap((w) => (w.dead || w.laser === null ? [] : [{ role: w.role, segment: w.laser }]));
