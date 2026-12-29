/**
 * Plausibility bounds for a finished run (spec 14.1, guide 8.18). All
 * numbers come from data/*.json so client tests and the Worker agree.
 */
import bossesJson from '../data/bosses.json' with { type: 'json' };
import gameJson from '../data/game.json' with { type: 'json' };
import miniBossesJson from '../data/mini-bosses.json' with { type: 'json' };
import progressionJson from '../data/progression.json' with { type: 'json' };
import type { GameModeWire } from './leaderboard-contract.ts';

export interface RunFacts {
  readonly mode: GameModeWire;
  readonly level: number;
  readonly bosses: number;
  readonly durationS: number;
  readonly victory: boolean;
}

export type RejectReason = 'bossesMismatch' | 'tooFast' | 'scoreTooHigh';

const rules = gameJson;
const endless = progressionJson.endless;
const campaignEnd = endless.startLevel - 1;
const bossLevels = new Map(progressionJson.bossLevels.map((b) => [b.level, b.boss]));
const miniBosses = new Map(miniBossesJson.levels.map((m) => [m.level, m.score * m.count]));
const bossScores = new Map(bossesJson.bosses.map((b) => [b.id, b.score]));
const maxBossScore = Math.max(...bossesJson.bosses.map((b) => b.score));

export const startLevelFor = (mode: GameModeWire): number => (mode === 'campaign' ? 1 : endless.startLevel);

const isMiniBossLevel = (level: number): boolean =>
  level >= endless.miniBossFirst && (level - endless.miniBossFirst) % endless.miniBossEvery === 0;

/** The most points the mini bosses of a Survival level may give; 0 where none can come. */
function survivalMinis(level: number): number {
  const { every, counts, threat, pointsPerThreat } = miniBossesJson.survival;
  if ((level - campaignEnd) % every !== 0) return 0;
  const most = Math.max(...counts.filter((c) => level >= c.fromLevel).map((c) => c.max));
  const dearest = Math.max(...Object.values(threat).flatMap((skills) => Object.values(skills)));
  return Math.round(dearest * pointsPerThreat) * Math.max(1, most);
}

/** The most bosses an Endless boss level may have. */
const mostBosses = (level: number): number =>
  Math.max(1, ...endless.bossCounts.filter((c) => level >= c.fromLevel).map((c) => c.max));

/** Campaign bosses defeated is fixed by the level reached. */
export function bossesRange(mode: GameModeWire, level: number, victory: boolean): readonly [number, number] {
  if (mode === 'endless' || level > campaignEnd) return [5, 5];
  const before = [...bossLevels.keys()].filter((l) => l < level).length;
  const atLevel = bossLevels.has(level) ? 1 : 0;
  return victory ? [before + atLevel, before + atLevel] : [before, before];
}

/** 12 s per normal level cleared plus 30 s per boss level cleared. */
export function minDuration(mode: GameModeWire, level: number, victory: boolean): number {
  const b = rules.scoreBounds;
  let total = 0;
  const last = victory ? level : level - 1;
  for (let l = startLevelFor(mode); l <= last; l++) {
    total += bossLevels.has(l) || (l > campaignEnd && isMiniBossLevel(l)) ? b.minSecondsPerBoss : b.minSecondsPerLevel;
  }
  return total;
}

function killRate(level: number): number {
  let rate = 0;
  for (const band of rules.scoreBounds.maxKillPointsPerSecond) if (level >= band.fromLevel) rate = band.value;
  return rate;
}

/** Upper bound on the score for the levels reached and time played. */
export function maxScore(facts: RunFacts): number {
  const s = rules.scoring;
  const b = rules.scoreBounds;
  const noHit = 1 + rules.scoring.bossNoHitShare;
  let total = 0;
  for (let l = 1; l <= facts.level; l++) {
    const boss = bossLevels.get(l);
    const mini = miniBosses.get(l);
    if (boss !== undefined) {
      total += (bossScores.get(boss) ?? maxBossScore) * noHit + b.comboCapPerLevel;
    } else if (mini !== undefined) {
      total += mini * noHit + b.comboCapPerLevel;
    } else if (l > campaignEnd && isMiniBossLevel(l)) {
      total += maxBossScore * noHit * mostBosses(l) + b.comboCapPerLevel;
    } else {
      const specials = s.greenStar * 2 + s.blueStar;
      total += (s.levelClearPerLevel + s.noHitPerLevel) * l + s.goldStar * rules.levelFlow.goal + specials + b.comboCapPerLevel;
      if (l > campaignEnd) total += survivalMinis(l) * noHit;
    }
  }
  const pointsScale = facts.level > campaignEnd ? 1 + endless.scorePerLevel * (facts.level - campaignEnd) : 1;
  total += facts.durationS * killRate(facts.level) * pointsScale;
  return Math.ceil(total);
}

export function checkRun(facts: RunFacts, score: number): RejectReason | null {
  const [lo, hi] = bossesRange(facts.mode, facts.level, facts.victory);
  if (facts.bosses < lo || facts.bosses > hi) return 'bossesMismatch';
  if (facts.durationS < minDuration(facts.mode, facts.level, facts.victory)) return 'tooFast';
  if (score > maxScore(facts)) return 'scoreTooHigh';
  return null;
}
