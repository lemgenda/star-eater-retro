/**
 * Endless missions (spec 13.2): what a level asks for and how the goals grow.
 * A boss level always asks for its bosses; every other level draws one of the
 * field missions, never the one of the level before.
 */
import type { GameConfig } from '../config/game-config.ts';
import { FIELD_MISSION_IDS, type FieldMissionId, type GrowingGoal } from '../config/endless-schema.ts';
import type { EnemyTypeId } from '../config/schemas.ts';
import type { Rng } from '../core/rng.ts';
import type { Mission, MissionId } from '../world/types.ts';

/** The part of a mission a saved run keeps; its goal follows from the level. */
export interface MissionChoice {
  readonly id: FieldMissionId;
  readonly target: EnemyTypeId | null;
}

export interface MissionRequest {
  /** The mission of the level before, which is not drawn again. */
  readonly avoid?: MissionId | undefined;
  /** The mission of a restored run. */
  readonly keep?: MissionChoice | undefined;
}

/** A goal at Endless sector `n`, which is 1 on the first Endless level. */
export const goalAt = (goal: GrowingGoal, n: number): number => goal.start + goal.step * Math.floor((n - 1) / goal.every);

function drawId(config: GameConfig, n: number, rng: Rng, avoid: MissionId | undefined): FieldMissionId {
  if (n === 1) return config.endless.missions.first;
  return rng.pick(FIELD_MISSION_IDS.filter((id) => id !== avoid));
}

/** The mission of a level without bosses; `drawTarget` picks the enemy type of a hunt. */
export function drawMission(
  config: GameConfig,
  n: number,
  rng: Rng,
  request: MissionRequest,
  drawTarget: () => EnemyTypeId,
): Mission {
  const m = config.endless.missions;
  const id = request.keep?.id ?? drawId(config, n, rng, request.avoid);
  switch (id) {
    case 'killAll':
      return { id, goal: goalAt(m.killAll, n) };
    case 'hunt':
      return { id, goal: goalAt(m.hunt, n), target: request.keep?.target ?? drawTarget() };
    case 'survive':
      return { id, goal: goalAt(m.survive, n) };
    case 'waves':
      return { id, goal: goalAt(m.waves, n), size: goalAt(m.waveSize, n) };
  }
}

/** What to store of a level's mission so that a restored run plays the same one. */
export function missionChoice(mission: Mission | null): MissionChoice | undefined {
  if (mission === null || mission.id === 'bosses') return undefined;
  return { id: mission.id, target: mission.id === 'hunt' ? mission.target : null };
}
