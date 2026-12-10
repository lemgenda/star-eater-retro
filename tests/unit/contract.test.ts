import { describe, expect, it } from 'vitest';
import {
  boardsFor,
  playerNameSchema,
  runSubmissionSchema,
  weekStart,
} from '../../shared/leaderboard-contract.ts';
import { validRun } from '../helpers/runs.ts';
import { bossesRange, checkRun, maxScore, minDuration, startLevelFor } from '../../shared/score-bounds.ts';

describe('leaderboard contract', () => {
  it('trims names and accepts letters in any script', () => {
    expect(playerNameSchema.parse('  Ana  Marija ')).toBe('Ana Marija');
    expect(playerNameSchema.safeParse('Čiča_7').success).toBe(true);
    expect(playerNameSchema.safeParse('').success).toBe(false);
    expect(playerNameSchema.safeParse('ThirteenChars').success).toBe(false);
    expect(playerNameSchema.safeParse('<script>').success).toBe(false);
  });

  it('validates submissions', () => {
    expect(runSubmissionSchema.safeParse(validRun()).success).toBe(true);
    expect(runSubmissionSchema.safeParse(validRun({ score: -1 })).success).toBe(false);
    expect(runSubmissionSchema.safeParse({ ...validRun(), runId: 'x' }).success).toBe(false);
  });

  it('routes assist runs to separate boards without a weekly board', () => {
    expect(boardsFor('campaign', false)).toEqual({ main: 'campaign', weekly: 'weekly-campaign' });
    expect(boardsFor('endless', true)).toEqual({ main: 'assist-endless', weekly: null });
  });

  it('starts weeks on Monday 00:00 UTC', () => {
    const sunday = Date.UTC(2026, 11, 13, 23, 0);
    expect(weekStart(sunday)).toBe(Date.UTC(2026, 11, 7));
    expect(weekStart(Date.UTC(2026, 11, 7))).toBe(Date.UTC(2026, 11, 7));
  });
});

describe('score bounds', () => {
  it('fixes campaign bosses by the level reached', () => {
    expect(bossesRange('campaign', 16, false)).toEqual([1, 1]);
    expect(bossesRange('campaign', 15, false)).toEqual([0, 0]);
    expect(bossesRange('campaign', 75, true)).toEqual([5, 5]);
    expect(bossesRange('endless', 80, false)).toEqual([5, 5]);
    expect(startLevelFor('endless')).toBe(76);
  });

  it('requires a minimum play time per cleared level', () => {
    expect(minDuration('campaign', 1, false)).toBe(0);
    expect(minDuration('campaign', 16, false)).toBe(14 * 12 + 30);
  });

  it('accepts a plausible run and rejects implausible ones', () => {
    const run = validRun();
    expect(checkRun(run, run.score)).toBeNull();
    expect(checkRun({ ...run, durationS: 5 }, run.score)).toBe('tooFast');
    expect(checkRun({ ...run, bosses: 1 }, run.score)).toBe('bossesMismatch');
    expect(checkRun(run, maxScore(run) + 1)).toBe('scoreTooHigh');
  });

  it('grows the score ceiling with time and level', () => {
    const base = { mode: 'campaign', level: 10, bosses: 0, durationS: 200, victory: false } as const;
    expect(maxScore({ ...base, durationS: 400 })).toBeGreaterThan(maxScore(base));
    expect(maxScore({ ...base, level: 11 })).toBeGreaterThan(maxScore(base));
  });
});
