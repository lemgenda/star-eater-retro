import type * as z from 'zod';
import arsenalJson from '../../../data/arsenal.json' with { type: 'json' };
import bossesJson from '../../../data/bosses.json' with { type: 'json' };
import difficultyJson from '../../../data/difficulty.json' with { type: 'json' };
import endlessJson from '../../../data/endless.json' with { type: 'json' };
import enemiesJson from '../../../data/enemies.json' with { type: 'json' };
import gameJson from '../../../data/game.json' with { type: 'json' };
import miniBossesJson from '../../../data/mini-bosses.json' with { type: 'json' };
import progressionJson from '../../../data/progression.json' with { type: 'json' };
import lemnetJson from '../../../data/lemnet.json' with { type: 'json' };
import wingmenJson from '../../../data/wingmen.json' with { type: 'json' };
import {
  bossesFileSchema,
  enemiesFileSchema,
  gameFileSchema,
  progressionFileSchema,
  type BossDef,
  type BossId,
  type EnemyDef,
  type EnemyTypeId,
  type GameRules,
  type ProgressionDef,
  type ProgressionFile,
  type TierDef,
} from './schemas.ts';
import { arsenalFileSchema, type ArsenalRules } from './arsenal-schema.ts';
import { difficultyFileSchema, type DifficultyRules } from './difficulty-schema.ts';
import { endlessFileSchema, type EndlessRules } from './endless-schema.ts';
import { miniBossesFileSchema, type MiniBossRules } from './mini-boss-schema.ts';
import { lemnetFileSchema, type LemnetRules } from './lemnet-schema.ts';
import { wingmenFileSchema, type WingmenRules } from './wingmen-schema.ts';
import { buildSpawnTables, type SpawnTables } from './spawn-tables.ts';

export class ConfigError extends Error {
  readonly issues: readonly string[];

  constructor(file: string, issues: readonly string[]) {
    super(`Invalid config ${file}: ${issues.join('; ')}`);
    this.name = 'ConfigError';
    this.issues = issues;
  }
}

export interface GameConfig {
  readonly rules: GameRules;
  readonly enemies: ReadonlyMap<EnemyTypeId, EnemyDef>;
  readonly enemiesByIndex: readonly EnemyDef[];
  readonly bosses: ReadonlyMap<BossId, BossDef>;
  readonly bossOrder: readonly BossDef[];
  readonly progression: ProgressionDef;
  /** Mini bosses of the campaign (data/mini-bosses.json). */
  readonly miniBosses: MiniBossRules;
  /** Weapons and mastery tracks (data/arsenal.json). */
  readonly arsenal: ArsenalRules;
  /** Endless Mode survival rules (data/endless.json). */
  readonly endless: EndlessRules;
  /** Threat of enemies and bosses (data/difficulty.json). */
  readonly difficulty: DifficultyRules;
  /** Wingmen of Survival (data/wingmen.json). */
  readonly wingmen: WingmenRules;
  /** LemNet and its Admiral (data/lemnet.json). */
  readonly lemnet: LemnetRules;
  /** Campaign and Endless spawn tables, derived from the two files above. */
  readonly spawnTables: SpawnTables;
}

export interface RawConfig {
  game: unknown;
  enemies: unknown;
  bosses: unknown;
  progression: unknown;
  miniBosses: unknown;
  arsenal: unknown;
  endless: unknown;
  difficulty: unknown;
  wingmen: unknown;
  lemnet: unknown;
}

export const bundledRawConfig = (): RawConfig => ({
  game: gameJson,
  enemies: enemiesJson,
  bosses: bossesJson,
  progression: progressionJson,
  miniBosses: miniBossesJson,
  arsenal: arsenalJson,
  endless: endlessJson,
  difficulty: difficultyJson,
  wingmen: wingmenJson,
  lemnet: lemnetJson,
});

function parse<T>(file: string, schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ConfigError(
      file,
      result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    );
  }
  return result.data;
}

/**
 * The showcase tiers with the levels their new type owns in enemies.json,
 * checked against the tier data: tiers follow the introduction order, and
 * each starts where the one before ended (past a boss or mini boss level
 * between them), up to the mixed band.
 */
function resolveTiers(
  progression: ProgressionFile,
  enemies: ReadonlyMap<EnemyTypeId, EnemyDef>,
  miniBosses: MiniBossRules,
  issues: string[],
): TierDef[] {
  const bossLevels = new Set([...progression.bossLevels, ...miniBosses.levels].map((b) => b.level));
  let next = 1;
  const tiers = progression.tiers.flatMap((tier, i) => {
    const def = enemies.get(tier.newType);
    if (def === undefined) {
      issues.push(`progression: unknown type ${tier.newType}`);
      return [];
    }
    if (def.index !== i + 1) issues.push(`progression: tier ${tier.newType} out of introduction order`);
    const [from, to] = def.levels;
    if (bossLevels.has(next)) next += 1;
    if (from !== next) issues.push(`enemies: ${def.id} levels start at ${from}, expected ${next}`);
    const span = to - from + 1;
    if (span !== tier.counts.length) {
      issues.push(`progression: tier ${tier.newType} counts length ${tier.counts.length} != ${span}`);
    }
    next = to + 1;
    return [{ ...tier, levels: def.levels }];
  });
  if (bossLevels.has(next)) next += 1;
  if (next !== progression.mixed.levels[0]) issues.push(`progression: mixed band starts at ${progression.mixed.levels[0]}, expected ${next}`);
  return tiers;
}

/** Every mini boss level must lie before its boss, and every skill must be one of that boss. */
function miniBossIssues(miniBosses: MiniBossRules, bosses: ReadonlyMap<BossId, BossDef>): string[] {
  const issues: string[] = [];
  for (const [id, boss] of bosses) {
    const known = new Set(boss.phases.flatMap((phase) => phase.attacks.map((a) => a.attack)));
    for (const skill of miniBosses.skills[id]) if (!known.has(skill)) issues.push(`big bosses: ${skill} is no attack of ${id}`);
  }
  for (const [id, threats] of Object.entries(miniBosses.survival.threat)) {
    const rated = Object.keys(threats).sort().join();
    if (rated !== [...miniBosses.skills[id as BossId]].sort().join()) issues.push(`big bosses: the threats of ${id} do not match its skills`);
  }
  for (const { level, boss, count } of miniBosses.levels) {
    if (level >= (bosses.get(boss)?.level ?? 0)) issues.push(`big bosses: level ${level} is not before ${boss}`);
    if (count > miniBosses.skills[boss].length) issues.push(`big bosses: too few skills for level ${level}`);
  }
  return issues;
}

/** Validate all data files and their cross references. Throws ConfigError. */
export function buildConfig(raw: RawConfig, santaSeason = false): GameConfig {
  const rules = parse('game.json', gameFileSchema, raw.game);
  const enemyList = parse('enemies.json', enemiesFileSchema, raw.enemies).enemies;
  const bossList = parse('bosses.json', bossesFileSchema, raw.bosses).bosses;
  const progression = parse('progression.json', progressionFileSchema, raw.progression);
  const miniBosses = parse('mini-bosses.json', miniBossesFileSchema, raw.miniBosses);
  const arsenal = parse('arsenal.json', arsenalFileSchema, raw.arsenal);
  const endless = parse('endless.json', endlessFileSchema, raw.endless);
  const difficulty = parse('difficulty.json', difficultyFileSchema, raw.difficulty);
  const wingmen = parse('wingmen.json', wingmenFileSchema, raw.wingmen);
  const lemnet = parse('lemnet.json', lemnetFileSchema, raw.lemnet);

  const issues: string[] = [];
  const enemies = new Map(enemyList.map((e) => [e.id, e] as const));
  if (enemies.size !== enemyList.length) issues.push('enemies: duplicate id');
  const byIndex = [...enemyList].sort((a, b) => a.index - b.index);
  byIndex.forEach((e, i) => {
    if (e.index !== i + 1) issues.push(`enemies: index ${e.index} out of order`);
  });
  const bosses = new Map(bossList.map((b) => [b.id, b] as const));
  if (bosses.size !== bossList.length) issues.push('bosses: duplicate id');
  for (const entry of progression.bossLevels) {
    const boss = bosses.get(entry.boss);
    if (boss?.level !== entry.level) {
      issues.push(`progression: boss ${entry.boss} level mismatch`);
    }
  }
  const tiers = resolveTiers(progression, enemies, miniBosses, issues);
  const [mixedFrom, mixedTo] = progression.mixed.levels;
  const mixedSpan = mixedTo - mixedFrom + 1 - miniBosses.levels.filter((m) => m.level >= mixedFrom && m.level <= mixedTo).length;
  if (mixedSpan !== progression.mixed.counts.length) {
    issues.push('progression: mixed counts length mismatch');
  }
  issues.push(...miniBossIssues(miniBosses, bosses));
  for (const { id } of bossList) {
    const priced = Object.keys(lemnet.bossPrices[id].skills).sort().join();
    if (priced !== [...miniBosses.skills[id]].sort().join()) issues.push(`lemnet: the prices of ${id} do not match its skills`);
  }
  const unlock = arsenal.starBlaster.unlock;
  if (unlock.toLevel >= progression.endless.startLevel - 1) {
    issues.push('arsenal: StarBlaster unlock must end before the final boss level');
  }
  const parts = endless.components;
  if (parts.ammoMagazine.max !== arsenal.starBlaster.magazine.maxCapacity) {
    issues.push('endless: ammoMagazine max must equal the magazine maxCapacity');
  }
  if (parts.energyCell.max !== arsenal.noseBeam.energy.maxCapacity) {
    issues.push('endless: energyCell max must equal the energy maxCapacity');
  }
  if (parts.structuralIntegrity.base !== endless.hull.start || parts.structuralIntegrity.max !== endless.hull.max) {
    issues.push('endless: structuralIntegrity must run from hull start to hull max');
  }
  const capacity = arsenal.shieldCapacitor.stats.capacity;
  const regen = arsenal.shieldRegulator.stats.regen;
  if (capacity.start !== endless.shield.start || capacity.best > endless.shield.max) {
    issues.push('arsenal: shieldCapacitor must start at shield start and stay within shield max');
  }
  if (regen.start !== endless.shield.regen || regen.best > endless.shield.maxRegen) {
    issues.push('arsenal: shieldRegulator must start at shield regen and stay within maxRegen');
  }
  const beamUnlock = arsenal.noseBeam.unlock;
  if (!(beamUnlock.collectable in endless.collectables)) issues.push(`arsenal: beam unlock ${beamUnlock.collectable} is not in the Endless spawn table`);
  if (beamUnlock.structuralIntegrityLevel > parts.structuralIntegrity.steps) issues.push('arsenal: beam unlock level above Structural Integrity steps');
  const milestones = [...arsenal.starBlaster.milestones, ...arsenal.noseBeam.milestones, ...arsenal.ionPulse.milestones];
  for (const m of milestones) if (m.rank > arsenal.masteryRanks) issues.push(`arsenal: milestone ${m.id} rank above masteryRanks`);
  if (new Set(milestones.map((m) => m.id)).size !== milestones.length) issues.push('arsenal: duplicate milestone id');
  if (issues.length > 0) throw new ConfigError('cross-reference', issues);

  return {
    rules,
    enemies,
    enemiesByIndex: byIndex,
    bosses,
    bossOrder: [...bossList].sort((a, b) => a.level - b.level),
    progression: { ...progression, tiers },
    miniBosses,
    arsenal,
    endless,
    difficulty,
    wingmen,
    lemnet,
    spawnTables: buildSpawnTables(rules, endless, santaSeason),
  };
}

let cached: GameConfig | null = null;

/** `santaSeason`: whether the event runs as the page opens; only the game itself asks the calendar. */
export function loadConfig(santaSeason = false): GameConfig {
  cached ??= buildConfig(bundledRawConfig(), santaSeason);
  return cached;
}

export function enemyByIndex(config: GameConfig, index: number): EnemyDef {
  const def = config.enemiesByIndex[index - 1];
  if (def === undefined) throw new RangeError(`No enemy with index ${index}`);
  return def;
}

export function enemyDef(config: GameConfig, id: EnemyTypeId): EnemyDef {
  const def = config.enemies.get(id);
  if (def === undefined) throw new RangeError(`No enemy ${id}`);
  return def;
}

export function bossDef(config: GameConfig, id: BossId): BossDef {
  const def = config.bosses.get(id);
  if (def === undefined) throw new RangeError(`No boss ${id}`);
  return def;
}
