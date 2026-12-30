/**
 * The shared mastery curve (design Section 6). With `n` uses and the
 * milestone `N`, a stat moves from `start` to `best` as
 * s(n) = start + (best - start) * min(1, n / N) ^ exponent.
 */
import type { MasteryTrack } from '../config/arsenal-schema.ts';

/** Share of the way from `start` to `best`, from 0 to 1. */
export const masteryFraction = (track: MasteryTrack, uses: number, exponent: number): number =>
  Math.min(1, Math.max(0, uses) / track.milestone) ** exponent;

export const masteryValue = (track: MasteryTrack, uses: number, exponent: number): number =>
  track.start + (track.best - track.start) * masteryFraction(track, uses, exponent);

export const milestoneReached = (track: MasteryTrack, uses: number): boolean => uses >= track.milestone;

/**
 * Uses required to reach `rank` (0 to `ranks`) on the rank curve:
 * uses(k) = milestone * (k / ranks) ^ rankExponent.
 */
export const usesForRank = (track: MasteryTrack, rank: number, ranks: number, rankExponent = 1): number => {
  const clamped = Math.min(ranks, Math.max(0, rank));
  return track.milestone * (clamped / ranks) ** rankExponent;
};

/**
 * Displayed rank (spec 20.5): inverse of `usesForRank`, capped at `ranks`.
 * With `rankExponent = 2`, early ranks come quickly (1%, 4%, 9%, 16%, 25% of N)
 * while higher ranks take progressively longer up to 100% at `ranks`.
 */
export const masteryRank = (track: MasteryTrack, uses: number, ranks: number, rankExponent = 1): number => {
  const fraction = Math.min(1, Math.max(0, uses) / track.milestone);
  return Math.min(ranks, Math.floor(ranks * fraction ** (1 / rankExponent) + 1e-12));
};
