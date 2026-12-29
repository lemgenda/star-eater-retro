/**
 * Plays the recorded run of a beta tester again (js/modules/recording/) and
 * says at every step what the AI player would have seen and what the person
 * did, in the shape of the browser recorder of `js/ai-agent-bridge.ts`.
 */
import { snapshotToAgentAction, type AgentAction, type RecordedTransition, type ShooterRole } from '../js/ai-agent-bridge.ts';
import type { GameConfig } from '../js/modules/config/game-config.ts';
import { choosePerk } from '../js/modules/endless/perks.ts';
import { CHECK_STEPS, checkOf, unpackMove, type PlayRecording } from '../js/modules/recording/play-recording.ts';
import { worldOfPlay } from '../js/modules/recording/play-start.ts';
import type { InputSnapshot } from '../js/modules/world/types.ts';
import { TrainingRun } from './training-run.ts';

/** Browsers may round the last digits of a sine in another way; more than this is another run. */
const SAME_PLACE = 0.01;

/** The model steers in eight directions; engine and brake of the keyboard become the way the ship faces, or none. */
function actionOf(input: InputSnapshot, facing: number): AgentAction {
  if (input.thrustHeld !== true) return snapshotToAgentAction(input, facing);
  return snapshotToAgentAction({ ...input, moveX: Math.cos(facing), moveY: Math.sin(facing) }, facing);
}

export interface Replay {
  readonly transitions: readonly RecordedTransition[];
  /** False when the replay left the run that was played; only the steps before are given. */
  readonly complete: boolean;
}

export function replayPlay(config: GameConfig, recording: PlayRecording, role: ShooterRole = 'campaign'): Replay {
  const world = worldOfPlay({ ...config, difficulty: recording.difficulty }, recording.start);
  const run = new TrainingRun(config, { seed: recording.start.seed, role }, world);
  const perks = [...recording.perks];
  const transitions: RecordedTransition[] = [];
  let steps = 0;
  /** The steps up to the last check that fitted. */
  let good = 0;
  const pickPerk = (): void => {
    while (perks[0]?.[0] === steps) {
      const picked = perks.shift()?.[1];
      const offered = world.run.perkOffer?.find((id) => id === picked);
      if (offered !== undefined) choosePerk(world, offered);
    }
  };
  pickPerk();
  for (const move of recording.moves) {
    const input = unpackMove(move);
    for (let i = 0; i < move[0]; i++) {
      const obs = run.observe();
      const action = actionOf(input, world.player.facing);
      const { reward, terminated } = run.play(input, action);
      steps += 1;
      transitions.push({ step: steps - 1, obs, action, reward, done: terminated });
      pickPerk();
      if (steps % CHECK_STEPS !== 0) continue;
      const played = recording.checks[steps / CHECK_STEPS - 1];
      if (played === undefined || checkOf(world).some((value, at) => Math.abs(value - (played[at] ?? Number.NaN)) > SAME_PLACE)) return { transitions: transitions.slice(0, good), complete: false };
      good = steps;
    }
  }
  return { transitions, complete: true };
}
