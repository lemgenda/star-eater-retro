/**
 * The score of the player in Survival, from 0 to 1 (docs/implementation-plan.md,
 * section 5.2). The ship and the levels cleared are read from the run as it
 * is; the form follows how the last levels went: each cleared level moves it
 * by `smoothing` toward that level, so the last three count for more than
 * three quarters. Everything comes from the run, never from a clock.
 */
import type { DifficultyRules } from '../config/difficulty-schema.ts';
import { COMPONENT_IDS } from '../config/endless-schema.ts';
import { masteryTracks } from '../mastery/mastery-tracks.ts';
import { campaignEnd } from '../progression/level-planner.ts';
import type { FlightLog, World } from '../world/types.ts';
import { newFlightLog } from '../world/world.ts';

type PilotRules = DifficultyRules['pilot'];

interface Part {
  readonly weight: number;
  /** Null when the level gave nothing to judge, such as no shot fired. */
  readonly value: number | null;
}

/** The weighted mean of the parts that have a value; null when none has. */
function mean(parts: readonly Part[]): number | null {
  let sum = 0;
  let weights = 0;
  for (const { weight, value } of parts) {
    if (value === null) continue;
    sum += weight * value;
    weights += weight;
  }
  return weights > 0 ? sum / weights : null;
}

/**
 * Share of shots that hit, and for a beam, which has no single shots, the
 * share of its time on a target; both together when both were used.
 */
function accuracy(rules: PilotRules, log: FlightLog): number | null {
  const hit = mean([
    { weight: log.shots, value: log.shots > 0 ? log.hits / log.shots : null },
    { weight: log.beamTime * rules.beamShotsPerSecond, value: log.beamTime > 0 ? log.beamOnTarget / log.beamTime : null },
  ]);
  return hit === null ? null : Math.min(1, hit / rules.goodAccuracy);
}

/** Kills against hull lost: `killsPerHull` kills for each whole hull give one half. */
function killsForDamage(rules: PilotRules, log: FlightLog): number | null {
  const paid = rules.killsPerHull * log.hullLost;
  return log.kills + paid > 0 ? log.kills / (log.kills + paid) : null;
}

/** Share of the items the player could use that were picked up in time. */
function usefulPickups(log: FlightLog): number | null {
  const seen = log.picked + log.missed;
  return seen > 0 ? log.picked / seen : null;
}

/** How one level went, from 0 to 1; null when it gave nothing to judge. */
export function levelForm(rules: PilotRules, log: FlightLog): number | null {
  return mean([
    { weight: rules.weights.kills, value: killsForDamage(rules, log) },
    { weight: rules.weights.accuracy, value: accuracy(rules, log) },
    { weight: rules.weights.hull, value: Math.max(0, 1 - log.hullLost) },
    { weight: rules.weights.pickups, value: usefulPickups(log) },
  ]);
}

/** How far the ship is upgraded: every component and mastery track counts the same. */
function shipStrength(world: World): number {
  const parts = COMPONENT_IDS.map((id) => world.run.components[id] / world.config.endless.components[id].steps);
  const tracks = masteryTracks(world.config).map((t) => Math.min(1, world.run.mastery.counters[t.counter] / t.track.milestone));
  const all = [...parts, ...tracks];
  return all.reduce((sum, v) => sum + v, 0) / all.length;
}

/** The score at this moment, for planning the next level. */
export function pilotScore(world: World): number {
  const rules = world.config.difficulty.pilot;
  const w = rules.weights;
  const cleared = Math.max(0, world.run.level - campaignEnd(world.config) - 1);
  const score = mean([
    { weight: w.ship, value: shipStrength(world) },
    { weight: w.levels, value: cleared / (cleared + rules.levelsForHalf) },
    { weight: w.kills + w.accuracy + w.hull + w.pickups, value: world.run.pilot.form },
  ]);
  return score ?? rules.start;
}

/** The log starts again after every level; only a level of Survival moves the form. */
export function recordLevel(world: World): void {
  const { pilot, mode, santa, lemnet } = world.run;
  const { log } = pilot;
  pilot.log = newFlightLog();
  if (mode !== 'endless' || santa !== null || lemnet !== null) return;
  const rules = world.config.difficulty.pilot;
  const level = levelForm(rules, log);
  if (level !== null) pilot.form += rules.smoothing * (level - pilot.form);
}
