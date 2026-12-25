/** Versioned, validated appearance settings authored by the ship sandbox. */
import * as z from 'zod';
import appearanceJson from '../data/ship-appearance.json' with { type: 'json' };
import { FUTURISTIC_SHIP_DESIGN_IDS } from './ship-designs.ts';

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
const appearanceSchema = z.object({
  version: z.literal(1),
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
});
export const shipAppearanceConfig = appearanceSchema.parse(appearanceJson);

/** Parse imported editor data against the exact production appearance contract. */
export function parseShipAppearanceConfig(value: unknown): z.infer<typeof appearanceSchema> {
  return appearanceSchema.parse(value);
}
