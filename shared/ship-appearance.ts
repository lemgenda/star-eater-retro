/** Versioned, validated appearance settings authored by the ship sandbox. */
import * as z from 'zod';
import appearanceJson from '../data/ship-appearance.json' with { type: 'json' };

const pointSchema = z.object({
  x: z.number().min(-0.5).max(0.5),
  y: z.number().min(-0.5).max(0.5),
});
const mountSchema = z.object({
  modules: z.object({
    noseBlasters: z.array(pointSchema).min(1).max(2),
    innerWingBlasters: z.array(pointSchema).min(1).max(2),
    thirdNoseBlaster: z.array(pointSchema).min(1).max(1),
    noseEmitter: z.array(pointSchema).min(1).max(1),
    wingTipLasers: z.array(pointSchema).min(1).max(2),
  }),
  engine: pointSchema,
});
const sheetViewsSchema = z.object({
  top: z.string().regex(/^[a-z0-9_-]+\.png$/i),
  left: z.string().regex(/^[a-z0-9_-]+\.png$/i),
  right: z.string().regex(/^[a-z0-9_-]+\.png$/i),
});
const appearanceSchema = z.object({
  version: z.literal(1),
  defaults: z.object({
    visualStyle: z.enum(['retro', 'modern', 'futuristic']),
    futuristicDesign: z.enum(['white', 'black', 'blue', 'cherry']),
    hullColor: z.string().regex(/^#[0-9a-f]{6}$/i),
    decalColor: z.string().regex(/^#[0-9a-f]{6}$/i).nullable(),
  }),
  futuristic: z.object({
    sheets: z.object({
      white: sheetViewsSchema,
      black: sheetViewsSchema,
      blue: sheetViewsSchema,
      cherry: sheetViewsSchema,
    }),
    orientations: z.object({
      white: z.enum(['down', 'up']),
      black: z.enum(['down', 'up']),
      blue: z.enum(['down', 'up']),
      cherry: z.enum(['down', 'up']),
    }),
    keyThresholds: z.object({
      white: z.number().int().min(0).max(80),
      black: z.number().int().min(0).max(80),
      blue: z.number().int().min(0).max(80),
      cherry: z.number().int().min(0).max(80),
    }),
    shields: z.object({
      white: z.object({ source: z.enum(['sprite', 'css']), scale: z.number().min(0.8).max(2), yOffset: z.number().min(-60).max(60) }),
      black: z.object({ source: z.enum(['sprite', 'css']), scale: z.number().min(0.8).max(2), yOffset: z.number().min(-60).max(60) }),
      blue: z.object({ source: z.enum(['sprite', 'css']), scale: z.number().min(0.8).max(2), yOffset: z.number().min(-60).max(60) }),
      cherry: z.object({ source: z.enum(['sprite', 'css']), scale: z.number().min(0.8).max(2), yOffset: z.number().min(-60).max(60) }),
    }),
  }),
  mounts: z.object({
    retro: mountSchema,
    modern: mountSchema,
    futuristic: mountSchema,
  }),
});
export const shipAppearanceConfig = appearanceSchema.parse(appearanceJson);
