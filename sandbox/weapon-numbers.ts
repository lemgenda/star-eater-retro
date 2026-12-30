/**
 * What the upgrade sliders of the sandbox are worth: the game's own mastery
 * tracks from `data/arsenal.json`. Step 1 is the start value and step 10 the
 * best one; between them a step stands where its rank begins in the game.
 */
import type { MasteryTrack } from '../js/modules/config/arsenal-schema.ts';
import { loadConfig } from '../js/modules/config/game-config.ts';
import { masteryRank, masteryValue, usesForRank } from '../js/modules/mastery/mastery-curve.ts';

/** The sliders the numbers depend on, 1 to 10 each. */
export interface WeaponSliders {
  readonly projDmg: number;
  readonly projRate: number;
  readonly projRange: number;
  readonly projSpeed: number;
  readonly beamDmg: number;
  readonly beamWidth: number;
  readonly beamReach: number;
  readonly beamSpeed: number;
  readonly ionRadius: number;
  readonly ionSpeed: number;
  readonly ionPower: number;
  readonly ionCool: number;
}

const { arsenal } = loadConfig();
const RANKS = arsenal.masteryRanks;
const RANK_EXP = arsenal.masteryRankExponent;

export const valueAt = (track: MasteryTrack, step: number): number =>
  masteryValue(track, step <= 1 ? 0 : usesForRank(track, step, RANKS, RANK_EXP), arsenal.masteryExponent);

const { starBlaster, noseBeam, ionPulse } = arsenal;
const rankOf = (milestones: readonly { readonly id: string; readonly rank: number }[], id: string): number => {
  const found = milestones.find((milestone) => milestone.id === id);
  if (found === undefined) throw new Error(`No milestone ${id}`);
  return found.rank;
};
const INNER_WING = rankOf(starBlaster.milestones, 'innerWingBlasters');
const THIRD_NOSE = rankOf(starBlaster.milestones, 'thirdNoseBlaster');
const DUAL = rankOf(noseBeam.milestones, 'dualLaser');
const REACH_BONUS = rankOf(ionPulse.milestones, 'pulseReach');
const SECOND_PULSE = rankOf(ionPulse.milestones, 'secondaryPulse');

export function blasterNumbers(s: WeaponSliders): { readonly speed: number; readonly range: number; readonly damage: number; readonly interval: number; readonly wings: boolean; readonly thirdNose: boolean } {
  const { bulletSpeed, range, damage, fireInterval } = starBlaster.stats;
  return {
    speed: valueAt(bulletSpeed, s.projSpeed),
    range: valueAt(range, s.projRange),
    damage: Math.round(valueAt(damage, s.projDmg)),
    interval: valueAt(fireInterval, s.projRate),
    wings: s.projDmg >= INNER_WING,
    thirdNose: s.projDmg >= THIRD_NOSE,
  };
}

/** The two beams of the wings always have the best value of every track, as in the game. */
export function beamNumbers(s: WeaponSliders): { readonly width: number; readonly range: number; readonly reachSpeed: number; readonly damagePerSecond: number; readonly dual: boolean } {
  const { width, range, reachSpeed, damagePerSecond } = noseBeam.stats;
  const dual = s.beamDmg >= DUAL;
  return {
    width: dual ? width.best : valueAt(width, s.beamWidth),
    range: dual ? range.best : valueAt(range, s.beamReach),
    reachSpeed: dual ? reachSpeed.best : valueAt(reachSpeed, s.beamSpeed),
    damagePerSecond: dual ? damagePerSecond.best : valueAt(damagePerSecond, s.beamDmg),
    dual,
  };
}

/**
 * The rank of every part of the beam. The sliders set four of them; the others
 * follow the energy the beam has used by the time its damage has its step.
 */
export function beamTrackRanks(s: WeaponSliders): Readonly<Record<keyof typeof noseBeam.stats, number>> {
  const { damagePerSecond, energyUse, cooldown, overheatChance, duration } = noseBeam.stats;
  const energy = Math.ceil(usesForRank(damagePerSecond, s.beamDmg, RANKS, RANK_EXP));
  const rank = (track: MasteryTrack): number => masteryRank(track, energy, RANKS, RANK_EXP);
  return {
    damagePerSecond: s.beamDmg,
    width: s.beamWidth,
    range: s.beamReach,
    reachSpeed: s.beamSpeed,
    energyUse: rank(energyUse),
    cooldown: rank(cooldown),
    overheatChance: rank(overheatChance),
    duration: rank(duration),
  };
}

export function pulseNumbers(s: WeaponSliders, secondary: boolean): { readonly radius: number; readonly speed: number; readonly damage: number; readonly push: number; readonly cooldown: number; readonly echoes: boolean; readonly echoDelay: number } {
  const { radius, expandTime, damage, push, cooldown } = ionPulse.stats;
  const reach = valueAt(radius, s.ionRadius) + (s.ionSpeed >= REACH_BONUS ? ionPulse.reachBonus : 0);
  const echoes = s.ionPower >= SECOND_PULSE;
  const share = secondary ? ionPulse.secondary.share : 1;
  return {
    radius: reach,
    speed: reach / valueAt(expandTime, s.ionSpeed),
    damage: Math.round(valueAt(damage, s.ionPower)) * share,
    push: valueAt(push, s.ionPower) * share,
    cooldown: valueAt(cooldown, s.ionCool) * (echoes ? ionPulse.secondary.cooldownFactor : 1),
    echoes,
    echoDelay: ionPulse.secondary.delay,
  };
}
