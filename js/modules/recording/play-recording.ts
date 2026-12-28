/**
 * A played run as a small file: how it started and every control pressed since.
 * The simulation is deterministic, so the same game version plays it again
 * exactly (tooling/play-replay.ts), and the training of the AI player learns
 * from what a person did. No picture, sound or name is in it.
 */
import * as z from 'zod';
import { difficultyFileSchema } from '../config/difficulty-schema.ts';
import { TEST_SHIP_MAX } from '../../../shared/test-ships.ts';
import { hangarSnapshotSchema } from '../profile/hangar-profile.ts';
import { runSnapshotSchema } from '../saves/run-snapshot.ts';
import type { InputSnapshot, World } from '../world/types.ts';

export const RECORDING_FORMAT = 1;
/** Steps between two checks that a replay is still the same run. */
export const CHECK_STEPS = 60;

const seedSchema = z.int().min(0).max(0xffff_ffff);
const optionsSchema = z.object({
  disableInversion: z.boolean(),
  invincible: z.boolean().exactOptional(),
  warp: z.boolean().exactOptional(),
  killerRam: z.boolean().exactOptional(),
});
const heldTokens = z.int().min(0).exactOptional();
const shared = { seed: seedSchema, options: optionsSchema, hangar: hangarSnapshotSchema, bonusPerk: z.boolean(), tokens: z.object({ save: heldTokens, load: heldTokens, pilot: heldTokens }).exactOptional() };

/** The start of a run: a new one, or one that goes on from a stored level. */
const startSchema = z.union([
  z.object({ ...shared, snapshot: runSnapshotSchema }),
  z.object({
    ...shared,
    mode: z.enum(['campaign', 'endless']),
    assist: z.boolean(),
    startLevel: z.int().min(1).exactOptional(),
    practiceRewards: z.boolean().exactOptional(),
    armed: z.boolean().exactOptional(),
    testShip: z.int().min(1).max(TEST_SHIP_MAX).exactOptional(),
  }),
]);

/** Steps with the same controls, then the controls; the keys are one number (`KEYS`). */
const moveSchema = z.tuple([z.int().min(1), z.number().min(-1).max(1), z.number().min(-1).max(1), z.int().min(0), z.number().min(-1).max(1).nullable()]);
export type RecordedMove = z.infer<typeof moveSchema>;

export const playRecordingSchema = z.object({
  format: z.literal(RECORDING_FORMAT),
  /** The game version that can replay it. */
  version: z.string().max(40),
  start: startSchema,
  difficulty: difficultyFileSchema,
  moves: z.array(moveSchema),
  /** Perks picked: after how many steps, and which. */
  perks: z.array(z.tuple([z.int().min(0), z.string().max(40)])),
  /** Place and score of the ship after every `CHECK_STEPS` steps. */
  checks: z.array(z.tuple([z.number(), z.number(), z.number()])),
});
export type PlayRecording = z.infer<typeof playRecordingSchema>;

const KEYS = ['shieldPressed', 'ionPressed', 'fireHeld', 'beamHeld', 'thrustHeld', 'brakeHeld'] as const;

export function packMove(input: InputSnapshot): RecordedMove {
  const keys = KEYS.reduce((sum, key, bit) => sum + (input[key] === true ? 2 ** bit : 0), 0);
  return [1, input.moveX, input.moveY, keys, input.turnX ?? null];
}

/** Left out and not pressed are the same to the simulation. */
export function unpackMove([, moveX, moveY, keys, turnX]: RecordedMove): InputSnapshot {
  const pressed = (key: (typeof KEYS)[number]): boolean => Math.floor(keys / 2 ** KEYS.indexOf(key)) % 2 === 1;
  return {
    moveX,
    moveY,
    ...(turnX === null ? {} : { turnX }),
    shieldPressed: pressed('shieldPressed'),
    ionPressed: pressed('ionPressed'),
    fireHeld: pressed('fireHeld'),
    beamHeld: pressed('beamHeld'),
    thrustHeld: pressed('thrustHeld'),
    brakeHeld: pressed('brakeHeld'),
  };
}

export const checkOf = ({ player, run }: World): [number, number, number] => [player.pos.x, player.pos.y, run.score];
