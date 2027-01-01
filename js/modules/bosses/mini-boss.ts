/**
 * Mini bosses (spec 11.6 and 13.1): smaller copies of the big bosses, each with one of its skills, without phases or weak moments.
 */
import type { MiniBossLevel, MiniBossRules } from '../config/mini-boss-schema.ts';
import { bossDef } from '../config/game-config.ts';
import type { BossAttackId, BossDef, WeightedBossAttack } from '../config/schemas.ts';
import { campaignMiniBoss } from '../progression/level-planner.ts';
import type { World } from '../world/types.ts';
import { createBoss } from './boss-system.ts';

/** The attack as the big boss uses it in this phase, or first uses it later. */
function attackOf(def: BossDef, skill: BossAttackId, phase: number): WeightedBossAttack {
  const attack = def.phases.slice(phase - 1).flatMap((p) => p.attacks).find((a) => a.attack === skill);
  if (attack === undefined) throw new RangeError(`${def.id} has no attack ${skill}`);
  return attack;
}

interface MiniBuild extends Pick<BossDef, 'level' | 'hp' | 'score'> {
  readonly phase: number;
  /** Its pause between two attacks, in pauses of the big boss. */
  readonly rest: number;
}

/** The mini version of a boss, with one skill. */
function miniBossDef(def: BossDef, rules: MiniBossRules, { phase: number, rest, ...build }: MiniBuild, skill: BossAttackId): BossDef {
  const { ownCooldown, ...attack } = attackOf(def, skill, number);
  const [first, second, third] = def.phases;
  const { cooldownScale, telegraphScale } = number === 1 ? first : number === 2 ? second : third;
  const phase = { cooldownScale, telegraphScale, attacks: [{ ...attack, weight: 1 }] };
  return {
    ...def,
    ...build,
    size: def.size * rules.size,
    baseCooldown: (ownCooldown ?? def.baseCooldown) * rest,
    vulnerability: [],
    phases: [phase, phase, phase],
  };
}

/**
 * One skill for each boss of the level: none twice, and none that the other
 * mini bosses of the same kind had in this run. A level begun again keeps
 * its skills.
 */
function drawSkills(world: World, level: MiniBossLevel): readonly BossAttackId[] {
  const { miniBosses } = world.config;
  const seen = world.run.miniSkills;
  const known = seen[level.level];
  if (known !== undefined) return known;
  const used = new Set(miniBosses.levels.filter((m) => m.boss === level.boss).flatMap((m) => seen[m.level] ?? []));
  const all = miniBosses.skills[level.boss];
  const fresh = all.filter((skill) => !used.has(skill));
  const pool = fresh.length < level.count ? [...all] : fresh;
  const drawn: BossAttackId[] = [];
  while (drawn.length < level.count) drawn.push(world.rng.pick(pool.filter((skill) => !drawn.includes(skill))));
  seen[level.level] = drawn;
  return drawn;
}

/** The mini bosses the plan of a Survival level chose. They grow with the level like the bosses there. */
function createSurvivalMinis(world: World, skills: readonly BossAttackId[]): void {
  const { config, run } = world;
  const { survival } = config.miniBosses;
  run.plan.bosses.forEach((id, i) => {
    const skill = skills[i];
    if (skill === undefined) throw new RangeError(`No skill for mini boss ${id}`);
    const def = bossDef(config, id);
    const score = Math.round((survival.threat[id][skill] ?? 0) * survival.pointsPerThreat);
    createBoss(world, miniBossDef(def, config.miniBosses, { level: run.level, phase: survival.phase, rest: 1, hp: def.hp, score }, skill), true, i, skills.length, skill);
  });
}

/** Put the mini bosses of the current level on the field. */
export function createMiniBosses(world: World): void {
  const { skills } = world.run.plan;
  if (skills !== undefined) {
    createSurvivalMinis(world, skills);
    return;
  }
  const level = campaignMiniBoss(world.config, world.run.level);
  if (level === null) throw new RangeError(`No mini boss on level ${String(world.run.level)}`);
  const def = bossDef(world.config, level.boss);
  const build: MiniBuild = { level: level.level, phase: level.phase, rest: world.config.miniBosses.campaignRest, hp: level.hits * def.bombDamage, score: level.score };
  drawSkills(world, level).forEach((skill, i) => {
    createBoss(world, miniBossDef(def, world.config.miniBosses, build, skill), false, i, level.count, skill);
  });
}
