/**
 * The ship setup an admin saves from the sandbox for every player: how the
 * ships look, where their guns and engine sit, and how they fly. It stands
 * over the game's own files (`data/ship-appearance.json`,
 * `data/ship-flight.json`), which stay the way back. The first style and
 * colours of a new player are not part of it.
 */
import * as z from 'zod';
import { shipAppearanceConfig, shipSetupSchema } from './ship-appearance.ts';
import { shipFlightSettings, flightSchema } from './ship-flight-settings.ts';

/** How far a saved setup may go: the ends of the sliders in the sandbox. */
export const FLIGHT_LIMITS = {
  turnSpeed: { min: 0.5, max: 8.5 },
  acceleration: { min: 100, max: 2000 },
  maxSpeed: { min: 100, max: 600 },
} as const;

const limited = ({ min, max }: { readonly min: number; readonly max: number }) => z.number().min(min).max(max);

/** Only pictures the game has: a new one needs a new version of the game. */
const GAME_SHEETS: ReadonlySet<string> = new Set(Object.values(shipAppearanceConfig.futuristic.sheets));

export const gameSetupSchema = z.object({
  version: z.literal(1),
  appearance: shipSetupSchema.refine(({ futuristic }) => Object.values(futuristic.sheets).every((name) => GAME_SHEETS.has(name)), 'a picture the game does not have'),
  flight: flightSchema.extend({
    turnSpeed: limited(FLIGHT_LIMITS.turnSpeed),
    acceleration: limited(FLIGHT_LIMITS.acceleration),
    maxSpeed: limited(FLIGHT_LIMITS.maxSpeed),
  }),
});
export type GameSetup = z.infer<typeof gameSetupSchema>;

/**
 * Put a setup in place of the game's own. In place, because the modules hold
 * on to these objects; call it before the game reads them, never during a run.
 */
export function applyGameSetup({ appearance, flight }: GameSetup): void {
  const { futuristic, mounts, parts } = structuredClone(appearance);
  Object.assign(shipAppearanceConfig.futuristic, futuristic);
  Object.assign(shipAppearanceConfig.mounts, mounts);
  if (parts === undefined) delete shipAppearanceConfig.parts;
  else shipAppearanceConfig.parts = parts;
  Object.assign(shipFlightSettings.flight, flight);
}

/** GET /game-setup, what every player gets, and POST /admin/game-setups, to save it; null is the game's own files. */
export const currentSetupSchema = z.object({ setup: gameSetupSchema.nullable() });

/** GET /admin/game-setups and the answer to every change: newest first, the first is in use. */
export const setupListSchema = z.object({
  versions: z.array(
    z.object({
      id: z.int(),
      by: z.string().nullable(),
      createdAt: z.int(),
      /** The version this one brought back. */
      restoredFrom: z.int().nullable(),
      /** The game's own files. */
      original: z.boolean(),
    }),
  ),
});
export type SetupVersion = z.infer<typeof setupListSchema>['versions'][number];
