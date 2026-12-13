/** Number shapes shared by every data file schema. */
import * as z from 'zod';

export const positive = z.number().positive();
export const nonNegative = z.number().nonnegative();
export const fraction = z.number().min(0).max(1);
/** A spawn rarity, 1 (common) to 8 (rarest): a key of `collectables.rarities` in game.json. */
export const rarityLevel = z.int().min(1).max(8);
