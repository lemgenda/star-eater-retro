/**
 * Lessons for the AI player, many worlds in one process: see
 * docs/training-bridge.md, "Lessons of the Scripted Pilot".
 *
 *   node scripts/training-lessons.ts '{"seats":12,"seed":900000000,"levels":{"15":12,"7":4}}'
 *   node scripts/training-lessons.ts '{"seats":12,"lessons":[{"level":15,"seed":30001}]}'
 *
 * Standard output carries rows of 32-bit floats, standard input the actions.
 */
import { z } from 'zod';
import { loadConfig } from '../js/modules/config/game-config.ts';
import { configureLogger } from '../js/modules/core/logger.ts';
import { Rng } from '../js/modules/core/rng.ts';
import { LESSON_ACTION, LessonWorlds, type Lesson } from '../tooling/lesson-worlds.ts';

configureLogger({ sink: (record) => process.stderr.write(`${JSON.stringify(record)}\n`) });

const config = loadConfig();
const level = z.coerce.number().int().min(1).max(config.progression.endless.startLevel - 1);
const seats = z.int().min(1).max(64);
const orderSchema = z.union([
  /** Endless practice: a level comes up as often as its number says. */
  z.strictObject({ seats, seed: z.int().min(0), levels: z.record(z.string(), z.int().min(1)) }),
  /** A test: exactly these lessons. */
  z.strictObject({ seats, lessons: z.array(z.strictObject({ level, seed: z.int().min(0) })).min(1) }),
]);

function* practice(seed: number, levels: Readonly<Record<string, number>>): Generator<Lesson> {
  const bag = Object.entries(levels).flatMap(([name, times]) => Array.from({ length: times }, () => level.parse(name)));
  const rng = new Rng(seed);
  for (let next = seed; ; next++) yield { level: rng.pick(bag), seed: next };
}

const order = orderSchema.parse(JSON.parse(process.argv[2] ?? '{}'));
const worlds = new LessonWorlds(config, order.seats, 'lessons' in order ? order.lessons : practice(order.seed, order.levels));
const send = (): boolean => process.stdout.write(Buffer.from(worlds.rows.slice().buffer));
const size = order.seats * LESSON_ACTION.length * Float32Array.BYTES_PER_ELEMENT;

send();
let waiting = Buffer.alloc(0);
for await (const chunk of process.stdin) {
  waiting = Buffer.concat([waiting, z.instanceof(Buffer).parse(chunk)]);
  while (waiting.length >= size) {
    worlds.step(new Float32Array(Uint8Array.from(waiting.subarray(0, size)).buffer));
    waiting = waiting.subarray(size);
    send();
  }
}
