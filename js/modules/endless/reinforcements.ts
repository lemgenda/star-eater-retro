/**
 * When a level sends reinforcements (docs/implementation-plan.md, section
 * 5.2, B3): the player is far ahead of the expected time with a whole ship.
 * Only missions that end with the enemies call them. Pure.
 */
import type { GameConfig } from '../config/game-config.ts';
import type { Rng } from '../core/rng.ts';
import type { MissionId } from '../world/types.ts';

const MISSIONS: readonly MissionId[] = ['killAll', 'waves'];

export interface Battle {
  readonly mission: MissionId;
  /** Threat of the enemies on the field when the level is full. */
  readonly field: number;
  /** Threat of every enemy the mission asks for, and what is left of it. */
  readonly budget: number;
  readonly left: number;
  /** Seconds of play in the level. */
  readonly elapsed: number;
  /** Hull left, from 0 to 1. */
  readonly hull: number;
  /** Reinforcements the level already sent. */
  readonly sent: number;
}

/** The threat to send now; 0 while the level goes on as it is. */
export function reinforcementThreat(config: GameConfig, rng: Rng, battle: Battle): number {
  const r = config.difficulty.reinforcements;
  if (!MISSIONS.includes(battle.mission) || battle.budget <= 0) return 0;
  const down = 1 - battle.left / battle.budget;
  const expected = battle.budget * r.secondsPerThreat;
  if (down < (r.threatDown[battle.sent] ?? Infinity) || battle.elapsed >= r.timeShare * expected || battle.hull <= r.hullAbove) return 0;
  return battle.field * rng.range(r.extra[0], r.extra[1]);
}
