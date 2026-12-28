/**
 * Turns the recorded runs of beta testers into training data: one file of JSON
 * lines for each recording, `{step, obs, action, reward, done}` on every line.
 *
 *   node scripts/export-play.ts <folder with recordings> <folder for the data> [role]
 *
 * A recording belongs to the game version that made it: check that version out
 * when the replay leaves the recorded run early (docs/training-bridge.md).
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { z } from 'zod';
import packageJson from '../package.json' with { type: 'json' };
import { SHOOTER_ROLES } from '../js/ai-agent-bridge.ts';
import { loadConfig } from '../js/modules/config/game-config.ts';
import { configureLogger } from '../js/modules/core/logger.ts';
import { playRecordingSchema } from '../js/modules/recording/play-recording.ts';
import { replayPlay } from '../tooling/play-replay.ts';

const [from, to, role = 'campaign'] = process.argv.slice(2);
const known = SHOOTER_ROLES.find((name) => name === role);
if (from === undefined || to === undefined || known === undefined) {
  throw new Error('Use: node scripts/export-play.ts <recordings> <data> [role]');
}
configureLogger({ sink: (record) => process.stderr.write(`${JSON.stringify(record)}\n`) });
const config = loadConfig();
mkdirSync(to, { recursive: true });
let failed = 0;
for (const name of readdirSync(from).filter((file) => file.endsWith('.json'))) {
  try {
    const recording = playRecordingSchema.parse(JSON.parse(readFileSync(join(from, name), 'utf8')));
    const { transitions, complete } = replayPlay(config, recording, known);
    writeFileSync(join(to, `${basename(name, '.json')}.jsonl`), transitions.map((line) => `${JSON.stringify(line)}\n`).join(''));
    const note = complete ? '' : `; stopped early, recorded with ${recording.version}, replayed with ${packageJson.version}`;
    process.stdout.write(`${name}: ${String(Math.round(transitions.length / 60))} s${note}\n`);
  } catch (error) {
    if (!(error instanceof z.ZodError) && !(error instanceof SyntaxError)) throw error;
    failed += 1;
    process.stderr.write(`${name}: no recording of the game (${error instanceof z.ZodError ? z.prettifyError(error) : error.message})\n`);
  }
}
if (failed > 0) process.exitCode = 1;
