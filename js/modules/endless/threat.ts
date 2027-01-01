/**
 * The threat of an enemy or a boss (docs/implementation-plan.md, section
 * 5.2): five shares from 0 to 1, each times its weight, times a factor for
 * the kind. A share compares a ship with the strongest of its class, so the
 * scale follows the data. Pure: the same data give the same threat.
 */
import type { GameConfig } from '../config/game-config.ts';
import { THREAT_SHARES, type DifficultyRules, type ThreatShare } from '../config/difficulty-schema.ts';
import type { BossDef, EnemyDef } from '../config/schemas.ts';

type Attack = EnemyDef['attack'];
type Simple<K extends Attack['kind']> = Extract<Attack, { kind: K }>;
type ThreatRules = DifficultyRules['threat'];

export interface Threat {
  readonly shares: Readonly<Record<ThreatShare, number>>;
  readonly total: number;
}

const strongest = <T>(list: readonly T[], value: (item: T) => number): number => Math.max(...list.map(value));

/** A value against the highest one; a class in which nobody has any gives 0. */
const share = (value: number, highest: number): number => (highest > 0 ? value / highest : 0);

const allAttacks = (config: GameConfig): Attack[] =>
  config.enemiesByIndex.flatMap((e): Attack[] => (e.attack.kind === 'dual' ? [e.attack, e.attack.burst, e.attack.beam] : [e.attack]));

const attacksOf = <K extends Attack['kind']>(config: GameConfig, kind: K): Simple<K>[] =>
  allAttacks(config).filter((a): a is Simple<K> => a.kind === kind);

/** Damage a second if every attack hits in full: the most a careless pilot can take. */
export function attackDamage(config: GameConfig, attack: Attack): number {
  const d = config.endless.damage;
  switch (attack.kind) {
    case 'ram':
      return d.contact / (attack.windup + attack.chargeDistance / attack.chargeSpeed + attack.cooldown);
    case 'burst':
      return (d.bullet * attack.shots) / (attack.windup + attack.cooldown);
    case 'beam':
      return (d.beamPerSecond * attack.active) / (attack.telegraph + attack.active + attack.cooldown);
    case 'dual': {
      const { burst, beam, burstWeight } = attack;
      const damage = burstWeight * d.bullet * burst.shots + (1 - burstWeight) * d.beamPerSecond * beam.active;
      const time = burstWeight * burst.windup + (1 - burstWeight) * (beam.telegraph + beam.active) + attack.cooldown;
      return damage / time;
    }
  }
}

/** How hard an attack is to escape: a charge that steers, a wide volley, a beam that turns. */
function powersOf(config: GameConfig, rules: ThreatRules, attack: Attack): number {
  const p = rules.powers;
  switch (attack.kind) {
    case 'ram':
      return p.ram.base + p.ram.steering * share(attack.steerDegPerSec, strongest(attacksOf(config, 'ram'), (a) => a.steerDegPerSec));
    case 'burst':
      return p.burst.base + p.burst.volley * share(attack.shots - 1, strongest(attacksOf(config, 'burst'), (a) => a.shots - 1));
    case 'beam': {
      // A sweep crosses its angle while the beam is live, a tracking beam turns every second.
      const turn = (a: Simple<'beam'>): number => Math.max(a.trackDegPerSec, a.sweepDeg / a.active);
      return p.beam.base + p.beam.turning * share(turn(attack), strongest(attacksOf(config, 'beam'), turn));
    }
    case 'dual':
      return p.dual.base + p.dual.burst * powersOf(config, rules, attack.burst) + p.dual.beam * powersOf(config, rules, attack.beam);
  }
}

function weigh(rules: ThreatRules, shares: Record<ThreatShare, number>, factor: number): Threat {
  return { shares, total: factor * THREAT_SHARES.reduce((sum, id) => sum + rules.weights[id] * shares[id], 0) };
}

export function enemyThreat(config: GameConfig, def: EnemyDef): Threat {
  const rules = config.difficulty.threat;
  const all = config.enemiesByIndex;
  const sizes = all.map((e) => e.size);
  const widest = Math.max(...sizes);
  const smallness = share(widest - def.size, widest - Math.min(...sizes));
  return weigh(
    rules,
    {
      hull: share(def.hp, strongest(all, (e) => e.hp)),
      damage: share(attackDamage(config, def.attack), strongest(all, (e) => attackDamage(config, e.attack))),
      pace: rules.pace.speed * share(def.speed, strongest(all, (e) => e.speed)) + rules.pace.smallness * smallness,
      cunning: rules.cunning.movement * rules.movement[def.movement] + rules.cunning.aim * rules.aim[def.aim],
      powers: Math.min(1, powersOf(config, rules, def.attack)),
    },
    rules.kinds[def.attack.kind],
  );
}

export function bossThreat(config: GameConfig, def: BossDef): Threat {
  const rules = config.difficulty.threat;
  const { bossHull } = config.progression.endless;
  const hull = share(bossHull[def.id], strongest(config.bossOrder, (b) => bossHull[b.id])) ** rules.bossHullCurve;
  return weigh(rules, { hull, ...rules.bosses[def.id] }, rules.kinds.boss);
}
