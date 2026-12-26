import * as z from 'zod';
import raw from '../data/ship-flight.json' with { type: 'json' };

export const flightSchema = z.object({
  zeroG: z.boolean(),
  driftPct: z.number().min(0).max(0.98),
  turnSpeed: z.number().positive(),
  spinInertia: z.number().min(0).max(0.95),
  acceleration: z.number().positive(),
  brakeRatio: z.number().min(0).max(1),
  maxSpeed: z.number().positive(),
});

const shipFlightSchema = z.object({
  version: z.literal(1),
  flight: flightSchema,
});

/** Validated shared defaults exported by the sandbox and consumed by the game. */
export const shipFlightSettings = shipFlightSchema.parse(raw);

/** Parse a flight file against the contract of the game. */
export const parseShipFlightSettings = (value: unknown): z.infer<typeof shipFlightSchema> => shipFlightSchema.parse(value);
