/**
 * Progress of the current Endless mission (spec 13.2): what counts, how much
 * is done, and when the level is cleared.
 */
import type { EnemyState, World } from '../world/types.ts';

/** Seconds a survival mission still asks for; 0 for every other mission. */
export function surviveLeft(world: World): number {
  const mission = world.run.plan.mission;
  return mission?.id === 'survive' ? Math.max(0, mission.goal - world.run.sectorTime) : 0;
}

/** Bosses beaten, enemies destroyed or waves cleared so far, never above the goal. */
export function missionDone(world: World): number {
  const mission = world.run.plan.mission;
  if (mission === null) return 0;
  if (mission.id !== 'bosses') return Math.min(mission.goal, world.run.progress);
  return mission.goal - world.bosses.filter((b) => !b.defeated).length;
}

/** Whether a level without bosses is cleared. */
export function missionCleared(world: World): boolean {
  const mission = world.run.plan.mission;
  if (mission === null || mission.id === 'bosses') return false;
  return mission.id === 'survive' ? surviveLeft(world) <= 0 : world.run.progress >= mission.goal;
}

/** How much of a level without bosses is done, 0 to 1; null while there are bosses. */
export function levelProgress(world: World): number | null {
  const { plan, progress } = world.run;
  if (plan.kind !== 'normal') return null;
  if (plan.mission === null) return Math.min(1, progress / world.config.rules.levelFlow.goal);
  const done = plan.mission.id === 'survive' ? plan.mission.goal - surviveLeft(world) : missionDone(world);
  return Math.min(1, done / plan.mission.goal);
}

/** Count a kill when the mission asks for it. */
export function countMissionKill(world: World, enemy: EnemyState): void {
  const mission = world.run.plan.mission;
  if (mission?.id === 'killAll' || (mission?.id === 'hunt' && enemy.def.id === mission.target)) world.run.progress += 1;
}

/** A destroyed enemy is replaced, except where whole waves or a bought fleet have to be beaten. */
export const enemiesReturn = (world: World): boolean =>
  world.run.plan.kind === 'normal' && world.run.plan.mission?.id !== 'waves' && world.run.lemnet === null;
