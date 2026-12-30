/**
 * Fits a planned Survival level to the player (docs/implementation-plan.md,
 * section 5.2). The planner draws the level as always; this trades its
 * enemies to the budget of the player's score and, once the bosses are drawn
 * by lot, chooses those and their escorts by it. The mission and its goal stay.
 * `active` in data/difficulty.json is the switch: off, every level is the
 * planner's own.
 */
import { enemyDef, type GameConfig } from '../config/game-config.ts';
import type { EnemyDef, EnemyTypeId } from '../config/schemas.ts';
import type { Rng } from '../core/rng.ts';
import { campaignEnd, endlessPopulation, enemyCount, mostBosses, planLevel, tally } from '../progression/level-planner.ts';
import { planRound } from '../lemnet/round.ts';
import type { LevelPlan, LevelPopulation, World } from '../world/types.ts';
import { chooseBosses, chooseMiniBosses, escortCount } from './boss-choice.ts';
import { followsPlayer } from './follows-player.ts';
import { isSurvivalMiniLevel } from './mini-boss-levels.ts';
import { missionChoice, type MissionRequest } from './missions.ts';
import { pilotScore } from './pilot-score.ts';
import { fitToBudget, groupThreat, levelBudget } from './threat-budget.ts';

export const defsOf = (config: GameConfig, population: readonly LevelPopulation[]): EnemyDef[] =>
  population.flatMap(({ type, count }) => Array.from({ length: count }, () => enemyDef(config, type)));

/** Enemies whose threat is the share of the level's budget that their number has in the level. */
function fitGroup(config: GameConfig, rng: Rng, group: readonly EnemyDef[], level: number, score: number, fixed: readonly EnemyDef[] = []): EnemyTypeId[] {
  const share = (group.length + fixed.length) / enemyCount(config, level);
  const budget = share * levelBudget(config, level - campaignEnd(config), score) - groupThreat(config, fixed);
  return [...fixed, ...fitToBudget(config, rng, group, budget)].map((e) => e.id);
}

/** The smaller ships beside the bosses of a level. */
const escorts = (config: GameConfig, rng: Rng, level: number, score: number): LevelPopulation[] =>
  tally(fitGroup(config, rng, defsOf(config, endlessPopulation(config, rng, escortCount(config, level))), level, score));

export function adaptPlan(config: GameConfig, plan: LevelPlan, rng: Rng, score: number): LevelPlan {
  const { mission, level } = plan;
  if (mission === null) return plan;
  if (isSurvivalMiniLevel(config, level)) {
    const minis = chooseMiniBosses(config, rng, level, score);
    return {
      ...plan,
      kind: 'miniBoss',
      bosses: minis.map((m) => m.boss),
      skills: minis.map((m) => m.skill),
      population: escorts(config, rng, level, score),
      mission: { id: 'bosses', goal: minis.length },
    };
  }
  if (plan.kind === 'endlessBoss') {
    // At first every boss comes once, alone and in the usual order.
    const { bossFirst, bossEvery } = config.progression.endless;
    const next = config.bossOrder[(level - bossFirst) / bossEvery];
    if (next !== undefined) return { ...plan, bosses: [next.id], mission: { id: 'bosses', goal: 1 } };
    const bosses = chooseBosses(config, rng, mostBosses(config, level), score).map((b) => b.id);
    return { ...plan, bosses, population: escorts(config, rng, level, score), mission: { id: 'bosses', goal: bosses.length } };
  }
  const drawn = defsOf(config, plan.population);
  const target = mission.id === 'hunt' ? mission.target : null;
  const fixed = drawn.filter((e) => e.id === target);
  const free = drawn.filter((e) => e.id !== target);
  return { ...plan, population: tally(fitGroup(config, rng, free, level, score, fixed)) };
}

/** The plan of `level` for this run. */
export function planFor(world: World, level: number, request: MissionRequest = {}): LevelPlan {
  if (world.nextDifficulty !== null) world.config = { ...world.config, difficulty: world.nextDifficulty };
  world.nextDifficulty = null;
  if (world.run.lemnet !== null) return planRound(world, world.run.lemnet, level);
  const plan = planLevel(world.config, level, world.rng, request);
  return followsPlayer(world) ? adaptPlan(world.config, plan, world.rng, pilotScore(world)) : plan;
}

/** Plan the first level of a run anew once the run knows its player. */
export function planFirstLevel(world: World): void {
  const { level, plan } = world.run;
  if (followsPlayer(world) || world.run.lemnet !== null) world.run.plan = planFor(world, level, { keep: missionChoice(plan.mission) });
}

/** The enemies of the next wave. */
export function wavePopulation(world: World, size: number): LevelPopulation[] {
  const drawn = endlessPopulation(world.config, world.rng, size);
  if (!followsPlayer(world)) return drawn;
  return tally(fitGroup(world.config, world.rng, defsOf(world.config, drawn), world.run.level, pilotScore(world)));
}
