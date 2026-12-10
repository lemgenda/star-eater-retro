/** A plausible level-5 campaign submission for contract and Worker tests. */
import type { RunSubmission } from '../../shared/leaderboard-contract.ts';

export const validRun = (over: Partial<RunSubmission> = {}): RunSubmission => ({
  runId: '0b9d6c1e-4c3a-4f7e-9a51-2f6d8e1c3b70',
  name: 'Ace',
  score: 300,
  level: 5,
  mode: 'campaign',
  bosses: 0,
  durationS: 120,
  assist: false,
  continues: 0,
  victory: false,
  ...over,
});
