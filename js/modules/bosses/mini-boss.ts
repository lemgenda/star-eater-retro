/**
 * Mini bosses of the campaign (spec 11.6): smaller copies of the next big
 * boss, each with one of its skills, without phases or weak moments.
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

/** The mini version of a boss for this level, with one skill. */
export function miniBossDef(def: BossDef, rules: MiniBossRules, level: MiniBossLevel, skill: BossAttackId): BossDef {
  const { ownCooldown, ...attack } = attackOf(def, skill, level.phase);
  const [first, second, third] = def.phases;
  const { cooldownScale, telegraphScale } = level.phase === 1 ? first : level.phase === 2 ? second : third;
  const phase = { cooldownScale, telegraphScale, attacks: [{ ...attack, weight: 1 }] };
  return {
    ...def,
    level: level.level,
    hp: level.hits * def.bombDamage,
    size: def.size * rules.size,
    score: level.score,
    baseCooldown: ownCooldown ?? def.baseCooldown,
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

/** Put the mini bosses of the current level on the field. */
export function createMiniBosses(world: World): void {
  const level = campaignMiniBoss(world.config, world.run.level);
  if (level === null) throw new RangeError(`No mini boss on level ${String(world.run.level)}`);
  const def = bossDef(world.config, level.boss);
  drawSkills(world, level).forEach((skill, i) => {
    createBoss(world, miniBossDef(def, world.config.miniBosses, level, skill), false, i, level.count, skill);
  });
}
