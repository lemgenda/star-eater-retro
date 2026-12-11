/** Number shapes shared by every data file schema. */
import * as z from 'zod';

export const positive = z.number().positive();
export const nonNegative = z.number().nonnegative();
export const fraction = z.number().min(0).max(1);
