/**
 * Lessons for the model that flies the player's ship: several campaign levels
 * run side by side, and for every step the scripted pilot says what it would
 * have done there. The model flies, so it learns from its own mistakes.
 *
 * Everything is a row of numbers, because text is too slow for this many steps.
 */
import { MOVE_VECTORS, snapshotToAgentAction, type AgentAction } from '../js/ai-agent-bridge.ts';
import { STATUS } from '../js/modules/ai/world-view.ts';
import type { GameConfig } from '../js/modules/config/game-config.ts';
import { STEP } from '../js/modules/core/game-loop.ts';
import type { World } from '../js/modules/world/types.ts';
import { botInput, moveScores } from './bot-pilot.ts';
import { newWorld, TrainingRun } from './training-run.ts';

/** One level to play. */
export interface Lesson {
  readonly level: number;
  readonly seed: number;
}

const EGO = 16;
const ROWS = 32;
const COLUMNS = 8;
const OBSERVATION = EGO + ROWS * COLUMNS + ROWS + STATUS.length;

/** The values of an action in their order, for the model and the pilot alike. */
export const LESSON_ACTION = ['move_dir', 'aim_x', 'aim_y', 'fire', 'dash', 'ion', 'beam'] as const;

/** What follows an action: how the lesson that just ended went; only zeros until then. */
export const LESSON_RESULT = ['done', 'won', 'level', 'livesLost', 'bossHull', 'seconds', 'seed'] as const;

/** Where each part of a row starts, and its length. */
export const LESSON_ROW = {
  action: OBSERVATION,
  result: OBSERVATION + LESSON_ACTION.length,
  /** How much worse than the best move the pilot finds each `move_dir`. */
  regret: OBSERVATION + LESSON_ACTION.length + LESSON_RESULT.length,
  length: OBSERVATION + LESSON_ACTION.length + LESSON_RESULT.length + MOVE_VECTORS.length,
} as const;

/** A lesson ends after this many steps, three minutes of the game. */
const MAX_STEPS = 10_800;

interface Seat {
  readonly lesson: Lesson;
  readonly world: World;
  readonly run: TrainingRun;
  steps: number;
  lives: number;
  livesLost: number;
  /** Share of the hull the boss of the level has left; -1 until it comes. */
  bossHull: number;
}

function actionOf(values: Float32Array): AgentAction {
  const at = (i: number): number => values[i] ?? 0;
  return { move_dir: at(0), aim_x: at(1), aim_y: at(2), fire: at(3), dash: at(4), ion: at(5), beam: at(6) };
}

export class LessonWorlds {
  readonly #config: GameConfig;
  readonly #lessons: Iterator<Lesson>;
  readonly #seats: (Seat | null)[];
  readonly #rows: Float32Array;

  /** `lessons` may be endless; a seat without a next one stays empty and answers zeros. */
  constructor(config: GameConfig, seats: number, lessons: Iterable<Lesson>) {
    this.#config = config;
    this.#lessons = lessons[Symbol.iterator]();
    this.#seats = Array.from({ length: seats }, () => this.#next());
    this.#rows = new Float32Array(seats * LESSON_ROW.length);
    for (let i = 0; i < seats; i++) this.#write(i);
  }

  /** One row for each seat; the next step overwrites it. */
  get rows(): Float32Array {
    return this.#rows;
  }

  /** One action for each seat, one after the other. */
  step(actions: Float32Array): void {
    const width = LESSON_ACTION.length;
    this.#seats.forEach((seat, i) => {
      if (seat === null) {
        this.#write(i);
        return;
      }
      const result = this.#fly(seat, actionOf(actions.subarray(i * width, (i + 1) * width)));
      if (result !== null) this.#seats[i] = this.#next();
      this.#write(i, result ?? []);
    });
  }

  #next(): Seat | null {
    const next = this.#lessons.next();
    if (next.done === true) return null;
    const lesson = next.value;
    const options = { ...lesson, role: 'campaign', mode: 'campaign', maxSteps: MAX_STEPS } as const;
    const world = newWorld(this.#config, 'campaign', options);
    const run = new TrainingRun(this.#config, options, world);
    return { lesson, world, run, steps: 0, lives: world.player.lives, livesLost: 0, bossHull: -1 };
  }

  /** The values of `LESSON_RESULT` once the lesson is over. */
  #fly(seat: Seat, action: AgentAction): number[] | null {
    const { world, lesson } = seat;
    const { info, terminated } = seat.run.step(action);
    seat.steps += 1;
    seat.livesLost += Math.max(0, seat.lives - world.player.lives);
    seat.lives = world.player.lives;
    const boss = world.bosses.find((b) => b.def.level === lesson.level && !b.defeated);
    if (boss !== undefined) seat.bossHull = boss.hp / boss.maxHp;
    const won = info.victory || info.level > lesson.level;
    if (!won && !terminated && seat.steps < MAX_STEPS) return null;
    return [1, Number(won), lesson.level, seat.livesLost, won ? 0 : seat.bossHull, seat.steps * STEP, lesson.seed];
  }

  #write(i: number, result: readonly number[] = []): void {
    const row = this.#rows.subarray(i * LESSON_ROW.length, (i + 1) * LESSON_ROW.length);
    row.fill(0);
    const seat = this.#seats[i] ?? null;
    if (seat !== null) {
      const { ego, entities, entity_mask: mask, status } = seat.run.observe();
      row.set([...ego, ...entities.flat(), ...mask, ...status]);
      const pilot = snapshotToAgentAction(botInput(seat.world), seat.world.player.facing);
      row.set(LESSON_ACTION.map((key) => pilot[key] ?? 0), LESSON_ROW.action);
      const scores = moveScores(seat.world, MOVE_VECTORS);
      const best = Math.min(...scores);
      row.set(scores.map((score) => score - best), LESSON_ROW.regret);
    }
    row.set(result, LESSON_ROW.result);
  }
}
