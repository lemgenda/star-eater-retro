/** Writes down the run of a beta tester while it is played; see play-recording.ts. */
import type { DifficultyRules } from '../config/difficulty-schema.ts';
import type { InputSnapshot, World } from '../world/types.ts';
import { CHECK_STEPS, checkOf, packMove, RECORDING_FORMAT, type PlayRecording, type RecordedMove } from './play-recording.ts';
import type { PlayStart } from './play-start.ts';

/** Half an hour; what comes after is not kept, so the memory stays small. */
const RECORDED_STEPS_MAX = 30 * 60 * 60;

export class PlayRecorder {
  readonly #version: string;
  #recording: PlayRecording | null = null;
  #steps = 0;
  #open = false;

  constructor(version: string) {
    this.#version = version;
  }

  /** Steps in the recording: 60 for a second of play. */
  get steps(): number {
    return this.#steps;
  }

  /** The run so far; null without one. */
  get recording(): PlayRecording | null {
    return this.#recording;
  }

  begin(start: PlayStart, difficulty: DifficultyRules): void {
    this.#recording = { format: RECORDING_FORMAT, version: this.#version, start: structuredClone(start), difficulty, moves: [], perks: [], checks: [] };
    this.#steps = 0;
    this.#open = true;
  }

  /** Something changed the run that the file cannot tell; what is recorded stays good. */
  close(): void {
    this.#open = false;
  }

  /** Another kind of run begins, which is not recorded. */
  forget(): void {
    this.#recording = null;
    this.#steps = 0;
    this.#open = false;
  }

  /** After the step of the simulation that `input` drove. */
  step(input: InputSnapshot, world: World): void {
    const recording = this.#recording;
    if (recording === null || !this.#open) return;
    const move = packMove(input);
    const last = recording.moves.at(-1);
    if (last !== undefined && same(last, move)) last[0] += 1;
    else recording.moves.push(move);
    this.#steps += 1;
    if (this.#steps % CHECK_STEPS === 0) recording.checks.push(checkOf(world));
    if (this.#steps >= RECORDED_STEPS_MAX) this.#open = false;
  }

  perk(id: string): void {
    if (this.#open) this.#recording?.perks.push([this.#steps, id]);
  }
}

const same = (a: RecordedMove, b: RecordedMove): boolean => a.every((value, i) => i === 0 || value === b[i]);
