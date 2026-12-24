/** The colours of enemy fire, and how they are kept apart from the player's. */
import { PALETTE, rgbDistance } from '../../../shared/ship-colours.ts';
import { DANGER } from './presenter.ts';

/** Enemy projectile colours: each must stay brighter than any background detail (spec 20.1). */
export const PROJECTILE_COLORS = {
  burst: '#ff6b6b',
  meteor: '#ff9f43',
  bigMeteor: '#ff7f11',
  skull: '#e0e0e0',
  missile: '#ff4d6d',
} as const;

/** The red, green and gold fire of the Santa ship moves enemy reds and oranges to blue while it flies. */
const BESIDE_SANTA: ReadonlyMap<string, string> = new Map([
  [DANGER, '#4d8dff'],
  [PROJECTILE_COLORS.burst, '#4d8dff'],
  [PROJECTILE_COLORS.missile, '#4d8dff'],
  [PROJECTILE_COLORS.meteor, '#38d0ff'],
  [PROJECTILE_COLORS.bigMeteor, '#38d0ff'],
]);

/** The colour enemy fire is drawn in; `santa` says whether the player flies the Santa ship. */
export const enemyFireColour = (colour: string, santa: boolean): string => (santa ? BESIDE_SANTA.get(colour) : undefined) ?? colour;

/** Whether a colour a player picks for a weapon is too close to enemy fire. */
export const looksLikeEnemyFire = (colour: string): boolean =>
  [DANGER, ...Object.values(PROJECTILE_COLORS)].some((danger) => rgbDistance(colour, danger) < PALETTE.minEnemyDistance);
