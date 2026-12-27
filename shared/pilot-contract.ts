/**
 * The pilot's portrait (docs/implementation-plan.md, Section 3.2), shared by
 * the game and the Worker: how many pilots a player may draw a day and for what, how large
 * the pictures are, and what the routes under `/me/avatar` say.
 */
import * as z from 'zod';
import { VISUAL_STYLE_IDS, type VisualStyleId } from './visual-styles.ts';

/** New pilots for each player and day (UTC), each for a Pilot Change Token. A picture of the same pilot in another style is free. */
export const PILOTS_PER_DAY = 1;

/** Side of the stored picture in pixels; Retro is this small so that its pixels are true ones. */
export const PORTRAIT_PX: Readonly<Record<VisualStyleId, number>> = { retro: 32, modern: 512, futuristic: 512 };

/** How long the game waits for a picture; the Worker frees a player's place after the same time. */
export const PORTRAIT_WAIT_MS = 60_000;

const styleSchema = z.enum(VISUAL_STYLE_IDS);

/** The player says only which style is on show, never a word for the picture. */
export const portraitRequestSchema = z.strictObject({ style: styleSchema });

export const pilotStatusSchema = z.object({
  /** A picture can be made now: the studio is set up and the day's free amount is not used up. */
  ready: z.boolean(),
  /** New pilots left today. No upper bound: game and Worker do not go live at the same moment. */
  left: z.int().min(0),
  /** Pilot Change Tokens held; a new pilot costs one. Added in v0.94.0: a Worker that predates it asks for none. */
  tokens: z.int().min(0).default(1),
  /** The player has a pilot; without one the 8 x 8 creature stands in. */
  pilot: z.boolean(),
  /** The pictures of the present pilot, by style; each has its own address. */
  pictures: z.partialRecord(styleSchema, z.uuid()),
});

export type PilotStatus = z.infer<typeof pilotStatusSchema>;
