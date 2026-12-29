/** Builds the plan for a level (spec Sections 11 and 13). Pure and seeded. */
import { enemyByIndex, type GameConfig } from '../config/game-config.ts';
import type { MiniBossLevel } from '../config/mini-boss-schema.ts';
import type { BossId, EnemyTypeId, TierDef } from '../config/schemas.ts';
import type { Rng, WeightedEntry } from '../core/rng.ts';
import { drawMission, type MissionRequest } from '../endless/missions.ts';
import type { LevelPlan, LevelPopulation, LevelScaling, Mission } from '../world/types.ts';

const NO_SCALING: LevelScaling = { speed: 1, cooldown: 1, hpScale: 1, points: 1 };

export const campaignEnd = (config: GameConfig): number =>
  config.progression.endless.startLevel - 1;

export function bossForLevel(config: GameConfig, level: number): BossId | null {
  return config.progression.bossLevels.find((b) => b.level === level)?.boss ?? null;
}

/** The mini boss level of the campaign at `level`, if it is one. */
export const campaignMiniBoss = (config: GameConfig, level: number): MiniBossLevel | null =>
  config.miniBosses.levels.find((m) => m.level === level) ?? null;

export function isMiniBossLevel(config: GameConfig, level: number): boolean {
  const e = config.progression.endless;
  return level >= e.miniBossFirst && (level - e.miniBossFirst) % e.miniBossEvery === 0;
}

/** The first mini-boss level at or after `level` (Endless cadence, HUD milestone). */
export function nextMiniBossLevel(config: GameConfig, level: number): number {
  const e = config.progression.endless;
  if (level <= e.miniBossFirst) return e.miniBossFirst;
  return e.miniBossFirst + Math.ceil((level - e.miniBossFirst) / e.miniBossEvery) * e.miniBossEvery;
}

/**
 * Enemy HP growth at an Endless sector `n`: `enemyHpGrowthPerSector` per
 * sector up to `enemyHpGrowthLate.fromSector`, then `share` of that rate.
 */
export function enemyHpScale(config: GameConfig, n: number): number {
  const rate = config.endless.enemyHpGrowthPerSector;
  const late = config.endless.enemyHpGrowthLate;
  const early = Math.min(n, late.fromSector);
  return 1 + rate * early + rate * late.share * Math.max(0, n - late.fromSector);
}

export function endlessScaling(config: GameConfig, level: number): LevelScaling {
  const e = config.progression.endless;
  const n = level - campaignEnd(config);
  return {
    speed: Math.min(e.speedCap, 1 + e.speedPerLevel * n),
    cooldown: Math.max(e.cooldownFloor, 1 - e.cooldownPerLevel * n),
    hpScale: enemyHpScale(config, n),
    points: 1 + e.scorePerLevel * n,
  };
}

/** Enemies counted by type, in the order of first appearance. */
export function tally(types: readonly EnemyTypeId[]): LevelPopulation[] {
  const counts = new Map<EnemyTypeId, number>();
  for (const t of types) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts].map(([type, count]) => ({ type, count }));
}

/**
 * Showcase tiers (spec 11.2): at least `newTypeShare` of the population is the
 * tier's new type; the rest cycles through the `recentTypes` types introduced
 * just before it, whatever their family, so every level mixes recent skills.
 */
function tierPopulation(config: GameConfig, tier: TierDef, level: number, rng: Rng): LevelPopulation[] {
  const { tiers, composition } = config.progression;
  const count = tier.counts[level - tier.levels[0]] ?? tier.counts.at(-1) ?? 1;
  const position = tiers.indexOf(tier);
  const recent = tiers.slice(Math.max(0, position - composition.recentTypes), position).map((t) => t.newType);
  if (recent.length === 0) return [{ type: tier.newType, count }];
  const fresh = Math.min(count, Math.max(1, Math.ceil(count * composition.newTypeShare)));
  const types: EnemyTypeId[] = Array.from({ length: fresh }, () => tier.newType);
  const start = rng.int(0, recent.length - 1);
  for (let i = 0; i < count - fresh; i++) {
    const type = recent[(start + i) % recent.length];
    if (type !== undefined) types.push(type);
  }
  return tally(types);
}

/** Spec 11.3 weight formula for type index k in the mixed band. */
export function mixedWeight(level: number, k: number, first: number, last: number, from: number, to: number): number {
  const t = (level - from) / (to - from);
  const span = last - first;
  return 1 + 3 * t * ((k - first) / span) + 3 * (1 - t) * ((last - k) / span);
}

function weightedTypes(
  config: GameConfig,
  rng: Rng,
  count: number,
  weight: (k: number) => number,
  min: number,
  max: number,
): LevelPopulation[] {
  const entries: WeightedEntry<EnemyTypeId>[] = [];
  for (let k = min; k <= max; k++) {
    entries.push({ value: enemyByIndex(config, k).id, weight: weight(k) });
  }
  return tally(Array.from({ length: count }, () => rng.weighted(entries)));
}

/** One entry per type, in the order of first appearance. */
function merge(parts: readonly LevelPopulation[]): LevelPopulation[] {
  return tally(parts.flatMap((p) => Array.from({ length: p.count }, () => p.type)));
}

/** The most bosses a boss level may have. */
export const mostBosses = (config: GameConfig, level: number): number =>
  Math.max(1, ...config.progression.endless.bossCounts.filter((c) => level >= c.fromLevel).map((c) => c.max));

function endlessBosses(config: GameConfig, level: number, rng: Rng): BossId[] {
  const e = config.progression.endless;
  const order = config.bossOrder.map((b) => b.id);
  const index = (level - e.miniBossFirst) / e.miniBossEvery;
  if (level < e.miniBossRandomFrom) {
    const id = order[index % order.length];
    return id === undefined ? [] : [id];
  }
  const count = rng.int(1, mostBosses(config, level));
  const picked: BossId[] = [];
  while (picked.length < count) picked.push(rng.pick(order.filter((id) => !picked.includes(id))));
  return picked;
}

/** How many enemies a Survival level has on the field. */
export function enemyCount(config: GameConfig, level: number): number {
  const e = config.progression.endless;
  const n = level - campaignEnd(config);
  return Math.min(e.populationCap, e.populationBase + Math.floor((n - 1) / e.populationStep));
}

/** Endless enemies: all types, weighted by tier. */
export const endlessPopulation = (config: GameConfig, rng: Rng, count: number): LevelPopulation[] =>
  weightedTypes(config, rng, count, (k) => k, 1, config.enemies.size);

/** The enemies of a mission's level, or of its first wave. */
function missionPopulation(config: GameConfig, rng: Rng, mission: Mission, count: number): LevelPopulation[] {
  if (mission.id === 'waves') return endlessPopulation(config, rng, mission.size);
  if (mission.id !== 'hunt') return endlessPopulation(config, rng, count);
  const targets = Math.max(1, Math.round(count * config.endless.missions.huntTargetShare));
  const others = endlessPopulation(config, rng, count - targets);
  return merge([{ type: mission.target, count: targets }, ...others]);
}

export function planLevel(config: GameConfig, level: number, rng: Rng, request: MissionRequest = {}): LevelPlan {
  const prog = config.progression;
  const boss = bossForLevel(config, level);
  if (boss !== null) {
    return { level, kind: 'boss', population: [], bosses: [boss], attackTokens: 1, scaling: NO_SCALING, mission: null };
  }
  if (level > campaignEnd(config)) {
    const e = prog.endless;
    const scaling = endlessScaling(config, level);
    const tokens = level >= e.tokensLateFrom ? e.tokensLate : e.tokens;
    if (isMiniBossLevel(config, level)) {
      const bosses = endlessBosses(config, level, rng);
      return {
        level,
        kind: 'endlessBoss',
        population: [],
        bosses,
        attackTokens: tokens,
        scaling,
        mission: { id: 'bosses', goal: bosses.length },
      };
    }
    const n = level - campaignEnd(config);
    const population = enemyCount(config, level);
    const mission = drawMission(config, n, rng, request, () => {
      const [drawn] = endlessPopulation(config, rng, 1);
      return drawn?.type ?? enemyByIndex(config, 1).id;
    });
    return {
      level,
      kind: 'normal',
      population: missionPopulation(config, rng, mission, population),
      bosses: [],
      attackTokens: tokens,
      scaling,
      mission,
    };
  }
  const mini = campaignMiniBoss(config, level);
  if (mini !== null) {
    const bosses = Array.from({ length: mini.count }, () => mini.boss);
    return { level, kind: 'miniBoss', population: [], bosses, attackTokens: 1, scaling: NO_SCALING, mission: null };
  }
  const [from, to] = prog.mixed.levels;
  if (level >= from && level <= to) {
    const minis = config.miniBosses.levels.filter((m) => m.level >= from && m.level < level).length;
    const count = prog.mixed.counts[level - from - minis] ?? prog.mixed.counts.at(-1) ?? 1;
    const { typeMin, typeMax } = prog.mixed;
    return {
      level,
      kind: 'normal',
      population: weightedTypes(
        config,
        rng,
        count,
        (k) => mixedWeight(level, k, typeMin, typeMax, from, to),
        typeMin,
        typeMax,
      ),
      bosses: [],
      attackTokens: prog.mixed.tokens,
      scaling: NO_SCALING,
      mission: null,
    };
  }
  const tier = prog.tiers.find((t) => level >= t.levels[0] && level <= t.levels[1]);
  if (tier === undefined) throw new RangeError(`No tier covers level ${level}`);
  return {
    level,
    kind: 'normal',
    population: tierPopulation(config, tier, level, rng),
    bosses: [],
    attackTokens: tier.tokens,
    scaling: NO_SCALING,
    mission: null,
  };
}

export const populationSize = (plan: LevelPlan): number =>
  plan.population.reduce((sum, p) => sum + p.count, 0);
