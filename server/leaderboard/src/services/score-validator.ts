/** Plausibility checks (spec 14.1): shared bounds plus wall-clock duration. */
import type { RunSubmission } from '../../../../shared/leaderboard-contract.ts';
import { checkRun, startLevelFor } from '../../../../shared/score-bounds.ts';
import { HttpError } from './http.ts';

/** Seconds of clock skew tolerated between client play time and the ticket. */
export const DURATION_SLACK_S = 5;

export function validateSubmission(run: RunSubmission, elapsedS: number): void {
  if (run.durationS > elapsedS + DURATION_SLACK_S) {
    throw new HttpError(422, 'implausible', 'durationExceedsTicket');
  }
  if (run.victory && run.mode !== 'campaign') throw new HttpError(422, 'implausible', 'victoryOutsideCampaign');
  if (run.continues > 0 && run.mode === 'campaign' && run.level < startLevelFor('endless') && !run.victory) {
    // Continues exist only in Endless; a campaign run that never reached Endless cannot have any.
    throw new HttpError(422, 'implausible', 'continuesOutsideEndless');
  }
  const reason = checkRun(run, run.score);
  if (reason !== null) throw new HttpError(422, 'implausible', reason);
}
