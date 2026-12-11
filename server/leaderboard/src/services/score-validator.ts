/** Plausibility checks (spec 14.1): shared bounds plus wall-clock duration. */
import type { GameModeWire } from '../../../../shared/leaderboard-contract.ts';
import { checkRun, startLevelFor } from '../../../../shared/score-bounds.ts';
import { HttpError } from './http.ts';

/** Seconds of clock skew tolerated between client play time and the ticket. */
export const DURATION_SLACK_S = 5;

/** What a finished run or a save claims; a save is never a victory. */
export interface ClaimedRun {
  readonly mode: GameModeWire;
  readonly score: number;
  readonly level: number;
  readonly bosses: number;
  readonly durationS: number;
  readonly continues: number;
  readonly victory: boolean;
}

/**
 * `elapsedS` includes play time credited by a loaded save; `loads` is how
 * many saves the run loaded, each of which counts as a continue.
 */
export function validateSubmission(run: ClaimedRun, elapsedS: number, loads = 0): void {
  if (run.durationS > elapsedS + DURATION_SLACK_S) {
    throw new HttpError(422, 'implausible', 'durationExceedsTicket');
  }
  if (run.victory && run.mode !== 'campaign') throw new HttpError(422, 'implausible', 'victoryOutsideCampaign');
  if (run.continues > loads && run.mode === 'campaign' && run.level < startLevelFor('endless') && !run.victory) {
    // Endless continues aside, a campaign run continues only by loading a save.
    throw new HttpError(422, 'implausible', 'continuesOutsideEndless');
  }
  const reason = checkRun(run, run.score);
  if (reason !== null) throw new HttpError(422, 'implausible', reason);
}
