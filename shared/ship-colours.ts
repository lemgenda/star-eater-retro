/**
 * The ship palette (docs/accounts-design.md, Section 10, phase H): base and
 * decal colours from data/ship-colours.json, plus a custom `#rrggbb` colour
 * a player may pick freely. Shared by the game (drawing and the picker) and
 * the Worker (validating profile updates). The workbench supplies the
 * default hull colour; profile selections take precedence.
 */
import * as z from 'zod';
import paletteJson from '../data/ship-colours.json' with { type: 'json' };
import { shipAppearanceConfig } from './ship-appearance.ts';

const HEX = /^#[0-9a-f]{6}$/u;
const hex = z.string().regex(HEX);
const entry = z.object({ id: z.string().regex(/^[a-z]{2,16}$/u), hex });

const paletteSchema = z
  .object({
    arenaBackground: hex,
    minContrast: z.number().min(1),
    minEnemyDistance: z.number().min(0),
    defaultBase: z.string(),
    base: z.array(entry).min(1),
    decal: z.array(entry).min(1),
  })
  .refine((p) => p.base.some((c) => c.id === p.defaultBase), { error: 'default base not in the palette' })
  .refine((p) => new Set(p.base.map((c) => c.id)).size === p.base.length, { error: 'duplicate base colour' })
  .refine((p) => new Set(p.decal.map((c) => c.id)).size === p.decal.length, { error: 'duplicate decal colour' });

export type Palette = z.infer<typeof paletteSchema>;
export const PALETTE: Palette = paletteSchema.parse(paletteJson);

export const BASE_IDS = PALETTE.base.map((c) => c.id);
export const DECAL_IDS = PALETTE.decal.map((c) => c.id);

/** A base colour id, or null for the configured default hull. */
export const shipBaseSchema = z.string().refine((id) => BASE_IDS.includes(id), { error: 'unknown base colour' }).nullable();
/** A decal colour id, or null for no decal. */
export const shipDecalSchema = z.string().refine((id) => DECAL_IDS.includes(id), { error: 'unknown decal colour' }).nullable();

/** A custom colour from the free picker: lower-case `#rrggbb`. */
export const customColourSchema = hex;
export const isCustomColour = (value: string | null): boolean => value !== null && HEX.test(value);

/** The default ship's hull colour. */
const DEFAULT_HULL = shipAppearanceConfig.defaults.hullColor;

/** The hull colour of a palette id or a custom colour; null or an unknown id is the configured default. */
export const baseHex = (id: string | null): string =>
  id !== null && isCustomColour(id) ? id : (PALETTE.base.find((c) => c.id === id)?.hex ?? DEFAULT_HULL);
/** The decal colour of a palette id or a custom colour; null or an unknown id draws no decal. */
export const decalHex = (id: string | null): string | null =>
  id !== null && isCustomColour(id) ? id : (PALETTE.decal.find((c) => c.id === id)?.hex ?? null);

/** WCAG relative luminance of a `#rrggbb` colour. */
function luminance(colour: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16) / 255);
  const [r = 0, g = 0, b = 0] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

/** Straight-line distance between two colours in RGB space (0 to 441). */
export function rgbDistance(a: string, b: string): number {
  const ch = (c: string): number[] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const x = ch(a);
  const y = ch(b);
  return Math.hypot(...x.map((v, i) => v - (y[i] ?? 0)));
}

/**
 * A custom hull below the palette's contrast floor gets a light outline,
 * so the ship stays visible on the arena background.
 */
export const needsOutline = (hull: string): boolean => contrast(hull, PALETTE.arenaBackground) < PALETTE.minContrast;
