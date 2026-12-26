/** Versioned, validated appearance settings authored by the ship sandbox. */
import * as z from 'zod';
import appearanceJson from '../data/ship-appearance.json' with { type: 'json' };
import { canonicalFuturisticShipDesign, FUTURISTIC_SHIP_DESIGN_IDS, type FuturisticShipDesign } from './ship-designs.ts';
import { DEFAULT_PART_LAYOUT, PART_LAYOUT_KEYS, PART_REACH, SHIP_PARTS, type PartLayout } from './ship-part-layout.ts';

const pointSchema = z.object({
  x: z.number().min(-0.5).max(0.5),
  y: z.number().min(-0.5).max(0.5),
});
export const shipMountSchema = z.object({
  modules: z.object({
    noseBlasters: z.array(pointSchema).min(1).max(2),
    innerWingBlasters: z.array(pointSchema).min(1).max(2),
    thirdNoseBlaster: z.array(pointSchema).min(1).max(1),
    noseEmitter: z.array(pointSchema).min(1).max(1),
    wingTipLasers: z.array(pointSchema).min(1).max(2),
  }),
  engine: pointSchema,
});
const designRecord = <T extends z.ZodType>(value: T) => z.record(z.enum(FUTURISTIC_SHIP_DESIGN_IDS), value);
const shieldSchema = z.object({
  source: z.enum(['sprite', 'css']),
  orientation: z.enum(['down', 'up']),
  scale: z.number().min(0.8).max(2),
  yOffset: z.number().min(-60).max(60),
});
const offsetSchema = z.object({ x: z.number().min(-PART_REACH).max(PART_REACH), y: z.number().min(-PART_REACH).max(PART_REACH) });
export const partLayoutSchema = z.object({
  order: z.array(z.enum(SHIP_PARTS)).length(SHIP_PARTS.length).refine((order) => new Set(order).size === order.length, 'every part once'),
  offsets: z.object({ engine: offsetSchema, beamWeapon: offsetSchema, projectileWeapon: offsetSchema, ionCore: offsetSchema }),
});
const appearanceSchema = z.object({
  version: z.literal(1),
  /** What a new player starts with. */
  defaults: z.object({
    visualStyle: z.enum(['retro', 'modern', 'futuristic']),
    futuristicDesign: z.enum(FUTURISTIC_SHIP_DESIGN_IDS),
    hullColor: z.string().regex(/^#[0-9a-f]{6}$/i),
    decalColor: z.string().regex(/^#[0-9a-f]{6}$/i).nullable(),
  }),
  futuristic: z.object({
    sheets: designRecord(z.string().regex(/^[a-z0-9_/-]+_topdown\.webp$/i)),
    orientations: designRecord(z.enum(['down', 'up'])),
    keyThresholds: designRecord(z.number().int().min(0).max(80)),
    shields: designRecord(shieldSchema),
  }),
  mounts: z.object({
    retro: shipMountSchema,
    modern: shipMountSchema,
    futuristic: shipMountSchema,
  }),
  /** Ships whose parts are moved or in another order; the others are drawn as they come. */
  parts: z.partialRecord(z.enum(PART_LAYOUT_KEYS), partLayoutSchema).optional(),
});
/** What an admin can save for every player: all but what a new player starts with. */
export const shipSetupSchema = appearanceSchema.omit({ version: true, defaults: true });

export const shipAppearanceConfig = appearanceSchema.parse(appearanceJson);

/** The layout of a ship in the game: a style whose ships are drawn, or a Futuristic design. */
export function partLayoutOf(ship: 'retro' | 'modern' | FuturisticShipDesign): PartLayout {
  const key = ship === 'retro' || ship === 'modern' ? ship : canonicalFuturisticShipDesign(ship);
  return (key === null ? undefined : shipAppearanceConfig.parts?.[key]) ?? DEFAULT_PART_LAYOUT;
}

/** Parse imported editor data against the exact production appearance contract. */
export function parseShipAppearanceConfig(value: unknown): z.infer<typeof appearanceSchema> {
  return appearanceSchema.parse(value);
}
