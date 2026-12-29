/**
 * Training on the real game: one JSON command per line in, one JSON answer per
 * line out. The commands and answers of the first training simulator
 * (headless_bridge.mjs) are valid here; what is new is optional.
 *
 *   {"cmd":"reset","seed":42,"role":"campaign","level":15,"mode":"campaign","max_steps":3600}
 *   {"cmd":"reset","seed":42,"role":"berserker","level":90,"pilot":"rules"}
 *   {"cmd":"step","action":{"move_dir":0..8,"aim_x":-1..1,"aim_y":-1..1,"fire":0|1,"dash":0|1,"ion":0|1,"beam":0|1}}
 *   {"cmd":"describe"}
 *
 * Start it with `node scripts/training-bridge.ts`.
 */
import readline from 'node:readline';
import { z } from 'zod';
import { SHOOTER_ROLES } from '../js/ai-agent-bridge.ts';
import { STATUS } from '../js/modules/ai/world-view.ts';
import { loadConfig } from '../js/modules/config/game-config.ts';
import { WINGMAN_ROLES } from '../js/modules/config/wingmen-schema.ts';
import { configureLogger } from '../js/modules/core/logger.ts';
import { TrainingRun } from '../tooling/training-run.ts';
import { WingmanRun, type WingmanOptions } from '../tooling/wingman-run.ts';

const flag = z.coerce.number().default(0);
const actionSchema = z.object({
  move_dir: z.coerce.number().default(0).transform((dir) => Math.min(8, Math.max(0, Math.trunc(dir)))),
  aim_x: z.coerce.number().default(1),
  aim_y: z.coerce.number().default(0),
  fire: flag,
  dash: flag,
  ion: flag,
  beam: flag,
});
const commandSchema = z.discriminatedUnion('cmd', [
  z.object({
    cmd: z.literal('reset'),
    seed: z.coerce.number().default(42).transform((seed) => Math.trunc(seed) >>> 0),
    role: z.string().optional(),
    mode: z.enum(['campaign', 'endless']).optional(),
    level: z.int().min(1).optional(),
    max_steps: z.int().min(1).optional(),
    ship: z.int().min(1).max(10).optional(),
    pilot: z.enum(['model', 'rules']).optional(),
  }),
  z.object({ cmd: z.literal('step'), action: actionSchema.default(() => actionSchema.parse({})) }),
  z.object({ cmd: z.literal('describe') }),
]);

// Standard output belongs to the answers.
configureLogger({ sink: (record) => process.stderr.write(`${JSON.stringify(record)}\n`) });

const config = loadConfig();

/** The player's ship, or for the roles of the wingmen one of them. */
function begin(options: WingmanOptions): TrainingRun | WingmanRun {
  const role = WINGMAN_ROLES.find((name) => name === options.role);
  return role === undefined ? new TrainingRun(config, options) : new WingmanRun(config, role, options);
}

let run = begin({ seed: 42 });

function answer(line: string): unknown {
  const command = commandSchema.parse(JSON.parse(line));
  switch (command.cmd) {
    case 'reset':
      run = begin({ ...command, maxSteps: command.max_steps });
      return run.observe();
    case 'step':
      return run.step(command.action);
    case 'describe':
      return { status: STATUS, roles: SHOOTER_ROLES, levels: config.progression.endless.startLevel - 1 };
  }
}

function reply(line: string): unknown {
  try {
    return answer(line);
  } catch (error) {
    if (error instanceof z.ZodError) return { error: z.prettifyError(error) };
    if (error instanceof SyntaxError || error instanceof RangeError) return { error: error.message };
    throw error;
  }
}

for await (const line of readline.createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  if (line.trim() !== '') process.stdout.write(`${JSON.stringify(reply(line))}\n`);
}
