/**
 * The shared mastery curve (design Section 6). With `n` uses and the
 * milestone `N`, a stat moves from `start` to `best` as
 * s(n) = start + (best - start) * min(1, n / N) ^ exponent.
 * Ranks are linear in the uses (spec 20.6): rank = min(10, floor(10 n / N)).
 */
import { MASTERY_RANKS, type MasteryTrack } from '../config/arsenal-schema.ts';

/** Share of the way from `start` to `best`, from 0 to 1. */
export const masteryFraction = (track: MasteryTrack, uses: number, exponent: number): number =>
  Math.min(1, Math.max(0, uses) / track.milestone) ** exponent;

export const masteryValue = (track: MasteryTrack, uses: number, exponent: number): number =>
  track.start + (track.best - track.start) * masteryFraction(track, uses, exponent);

export const milestoneReached = (track: MasteryTrack, uses: number): boolean => uses >= track.milestone;

/** The displayed rank, 0 to 10: one rank per tenth of the goal. */
export const masteryRank = (track: MasteryTrack, uses: number): number =>
  Math.min(MASTERY_RANKS, Math.floor((MASTERY_RANKS * Math.max(0, uses)) / track.milestone));

/** Uses that reach `rank` of a track. */
export const usesForRank = (track: MasteryTrack, rank: number): number => (track.milestone * rank) / MASTERY_RANKS;
