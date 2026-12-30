/**
 * Training on the real game: one JSON command per line in, one JSON answer per
 * line out. The commands and answers of the first training simulator
 * (headless_bridge.mjs) are valid here; what is new is optional.
 *
 *   {"cmd":"reset","seed":42,"role":"campaign","level":15,"mode":"campaign","max_steps":3600}
 *   {"cmd":"reset","seed":42,"role":"berserker","level":90,"pilot":"rules"}
 *   {"cmd":"reset","seed":42,"role":"lemnet","buyer":"model","commander":"model","opponent":"bot","round":1,"rounds":10}
 *   {"cmd":"step","action":{"move_dir":0..8,"aim_x":-1..1,"aim_y":-1..1,"fire":0|1,"dash":0|1,"ion":0|1,"beam":0|1}}
 *   {"cmd":"step","admiral":{"choice":3}} (docs/training-bridge.md, "The Admiral of LemNet")
 *   {"cmd":"describe"}
 *
 * Start it with `node scripts/training-bridge.ts`.
 */
import readline from 'node:readline';
import { z } from 'zod';
import { SHOOTER_ROLES } from '../js/ai-agent-bridge.ts';
import { describeAdmiral } from '../js/modules/ai/admiral-view.ts';
import { STATUS } from '../js/modules/ai/world-view.ts';
import { loadConfig } from '../js/modules/config/game-config.ts';
import { WINGMAN_ROLES } from '../js/modules/config/wingmen-schema.ts';
import { configureLogger } from '../js/modules/core/logger.ts';
import { AdmiralRun, type AdmiralOptions } from '../tooling/admiral-run.ts';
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
const side = z.enum(['model', 'rules']).optional();
const place = z.coerce.number().default(0).transform((x) => Math.min(1, Math.max(-1, x)));
const admiralSchema = z.object({
  choice: z.int().min(0).optional(),
  units: z.array(z.object({ go: flag, x: place, y: place, hold: flag, attack: flag })).optional(),
  reserve: flag,
  player: actionSchema.optional(),
});
const commandSchema = z.discriminatedUnion('cmd', [
  z.object({
    cmd: z.literal('reset'),
    seed: z.coerce.number().default(42).transform((seed) => Math.trunc(seed) >>> 0),
    role: z.string().optional(),
    mode: z.enum(['campaign', 'endless']).optional(),
    level: z.int().min(1).optional(),
    max_steps: z.int().min(1).optional(),
    ship: z.int().min(0).max(10).optional(),
    pilot: side,
    buyer: side,
    commander: side,
    opponent: z.enum(['bot', 'model']).optional(),
    round: z.int().min(1).optional(),
    rounds: z.int().min(1).optional(),
  }),
  z.object({ cmd: z.literal('step'), action: actionSchema.default(() => actionSchema.parse({})), admiral: admiralSchema.default(() => admiralSchema.parse({})) }),
  z.object({ cmd: z.literal('describe') }),
]);

// Standard output belongs to the answers.
configureLogger({ sink: (record) => process.stderr.write(`${JSON.stringify(record)}\n`) });

const config = loadConfig();

const ADMIRAL = 'lemnet';

/** The Admiral of LemNet, one of the wingmen, or else the player's ship. */
function begin(options: WingmanOptions & AdmiralOptions): TrainingRun | WingmanRun | AdmiralRun {
  if (options.role === ADMIRAL) return new AdmiralRun(config, options);
  // Only the Admiral meets a player with the bare ship at level 0.
  if (options.ship === 0) throw new RangeError('The parts of a ship have the levels 1 to 10');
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
      return run instanceof AdmiralRun ? run.step(command.admiral) : run.step(command.action);
    case 'describe':
      return { status: STATUS, roles: SHOOTER_ROLES, levels: config.progression.endless.startLevel - 1, admiral: describeAdmiral(config) };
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
