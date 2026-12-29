/**
 * What a setting means for players, worked out with the rules of the game:
 * the threat by level, the next levels, and the enemies by threat. Pure.
 */
import type { DifficultyRules } from '../js/modules/config/difficulty-schema.ts';
import { bossDef, enemyDef, type GameConfig } from '../js/modules/config/game-config.ts';
import type { BossAttackId, BossId, EnemyDef } from '../js/modules/config/schemas.ts';
import { Rng } from '../js/modules/core/rng.ts';
import { adaptPlan, defsOf } from '../js/modules/endless/adaptive-level.ts';
import { threatPoints } from '../js/modules/endless/kill-points.ts';
import { bossThreat, enemyThreat } from '../js/modules/endless/threat.ts';
import { groupThreat } from '../js/modules/endless/threat-budget.ts';
import { campaignEnd, planLevel } from '../js/modules/progression/level-planner.ts';
import { stringsEn } from '../js/modules/ui/strings-en.ts';
import type { MissionId } from '../js/modules/world/types.ts';

export const PLAYERS = ['weak', 'average', 'strong'] as const;
export type PlayerKind = (typeof PLAYERS)[number];

/** Score of the test pilots of the report of 2026-12-28 after `n` levels: a start, and what more levels add. */
const SCORES: Readonly<Record<PlayerKind, readonly [number, number]>> = { weak: [0.1, 0.25], average: [0.18, 0.4], strong: [0.3, 0.55] };
const LEVELS_FOR_HALF = 20;

const scoreOf = (kind: PlayerKind, n: number): number => {
  const [start, more] = SCORES[kind];
  return start + (more * n) / (n + LEVELS_FOR_HALF);
};

/** Levels without bosses of any size. */
export const CHART_LEVELS = [76, 81, 86, 92, 101, 111, 122, 134, 146, 158, 171, 186, 201] as const;
/** Levels drawn for one point of the chart. */
const DRAWS = 12;

export type ThreatPoint = Readonly<Record<PlayerKind | 'today', number>> & { readonly level: number };

const withRules = (config: GameConfig, difficulty: DifficultyRules): GameConfig => ({ ...config, difficulty });
const mean = (values: readonly number[]): number => values.reduce((sum, v) => sum + v, 0) / values.length;

export function threatByLevel(config: GameConfig, rules: DifficultyRules): ThreatPoint[] {
  const changed = withRules(config, rules);
  return CHART_LEVELS.map((level) => {
    const plans = Array.from({ length: DRAWS }, (_, seed) => planLevel(config, level, new Rng(seed), { keep: { id: 'killAll', target: null } }));
    const met = (kind: PlayerKind): number =>
      mean(plans.map((plan, seed) => groupThreat(changed, defsOf(config, adaptPlan(changed, plan, new Rng(seed + DRAWS), scoreOf(kind, level - campaignEnd(config))).population))));
    return { level, today: mean(plans.map((plan) => groupThreat(config, defsOf(config, plan.population)))), weak: met('weak'), average: met('average'), strong: met('strong') };
  });
}

export interface LevelForecast {
  readonly level: number;
  readonly mission: string;
  readonly enemies: string;
  readonly threat: string;
  readonly reinforcements: boolean;
}

const MISSION_NAMES: Readonly<Record<MissionId, string>> = {
  killAll: stringsEn['mission.killAll'],
  hunt: stringsEn['mission.hunt'],
  survive: stringsEn['mission.survive'],
  waves: stringsEn['mission.waves'],
  bosses: stringsEn['mission.bosses'],
};

const FAMILY_NAMES = { rammer: 'rammer', shooter: 'shooter', beamShooter: 'beam shooter', destroyer: 'destroyer' } as const;
const familyOf = ({ id }: EnemyDef): keyof typeof FAMILY_NAMES => id.slice(0, id.indexOf('.')) as keyof typeof FAMILY_NAMES;

function counted(enemies: readonly EnemyDef[]): string {
  const counts = new Map<string, number>();
  for (const e of enemies) counts.set(FAMILY_NAMES[familyOf(e)], (counts.get(FAMILY_NAMES[familyOf(e)]) ?? 0) + 1);
  return [...counts].map(([name, n]) => `${String(n)} ${name}${n === 1 ? '' : 's'}`).join(', ');
}

/** A boss of a level: a mini boss has a skill, and the threat measured with it. */
function bossForecast(config: GameConfig, id: BossId, skill: BossAttackId | undefined): { readonly name: string; readonly threat: number } {
  const name = stringsEn[`boss.${id}`];
  if (skill === undefined) return { name, threat: bossThreat(config, bossDef(config, id)).total };
  return { name: `Mini ${name} (${stringsEn[`skill.${skill}`]})`, threat: config.miniBosses.survival.threat[id][skill] ?? 0 };
}

/** The next `count` levels as one draw of the lot, given by `seed`. */
export function nextLevels(config: GameConfig, rules: DifficultyRules, kind: PlayerKind, from: number, count: number, seed: number): LevelForecast[] {
  const changed = withRules(config, rules);
  return Array.from({ length: count }, (_, i) => {
    const level = from + i;
    const rng = new Rng(seed * 1000 + level);
    const plan = adaptPlan(changed, planLevel(config, level, rng), rng, scoreOf(kind, level - campaignEnd(config)));
    const enemies = defsOf(config, plan.population);
    const ships = counted(enemies);
    const small = String(Math.round(groupThreat(changed, enemies)));
    const bosses = plan.bosses.map((id, slot) => bossForecast(changed, id, plan.skills?.[slot]));
    const big = String(Math.round(bosses.reduce((sum, boss) => sum + boss.threat, 0)));
    const mission = plan.mission?.id ?? 'killAll';
    return {
      level,
      mission: MISSION_NAMES[mission],
      enemies: [bosses.map(({ name }) => name).join(', '), ships].filter((part) => part !== '').join(' with '),
      threat: bosses.length === 0 ? small : `${big} boss${ships === '' ? '' : ` + ${small}`}`,
      reinforcements: mission === 'killAll' || mission === 'waves',
    };
  });
}

export interface EnemyForecast {
  readonly name: string;
  readonly threat: number;
  readonly pointsToday: number;
  readonly points: number;
}

/** Every enemy, the most dangerous first. */
export function enemiesByThreat(config: GameConfig, rules: DifficultyRules): EnemyForecast[] {
  const changed = withRules(config, rules);
  return config.enemiesByIndex
    .map(({ id }) => {
      const def = enemyDef(config, id);
      const colour = id.slice(id.indexOf('.') + 1);
      return {
        name: `${colour.charAt(0).toUpperCase()}${colour.slice(1)} ${FAMILY_NAMES[familyOf(def)]}`,
        threat: enemyThreat(changed, def).total,
        pointsToday: def.points,
        points: threatPoints(changed, def),
      };
    })
    .sort((a, b) => b.threat - a.threat);
}
