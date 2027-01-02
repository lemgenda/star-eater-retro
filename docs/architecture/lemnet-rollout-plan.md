# LemNet Admiral Rollout Plan

Prepares LemNet for promotion from admin-only testing to public release once
the trained Admiral model beats the fixed-rules Admiral.

## 1. Baseline vs. Trained Model Comparison

Record the baseline from the fixed-rules Admiral before evaluating any trained
checkpoint:

| Metric               | Baseline | Trained | Pass Bar         | Result |
| -------------------- | -------- | ------- | ---------------- | ------ |
| Mean round reached   | 27.05    | 23.59   | Lower than base  | Pass   |
| Runs the player wins | 55 %     | 7 %     | Lower than base  | Pass   |
| Damage / round       | 0.148    | 0.378   | Higher than base | Pass   |
| Strategy diversity   | All 7    | All 7   | Uses all 7       | Pass   |
| Invalid orders       | 0        | 0       | 0                | Pass   |

The trained side was measured on 2027-01-02 as it plays in the game (v1.2.0),
over the 400 held-out runs of the baseline: 373 wins against 179. The lead in won
runs is 48 points. Damage counts every round on both sides. Invalid orders were
counted in 60 runs by the trainer: 1,165 purchases and 267,535 orders to single
units. The opponent was the test pilot, not a person.

An earlier measurement said 81 %. In it, and in the whole training, the fixed
rules bought the fleet after every round with a boss, because the run of the
training did not ask the model there. That is repaired in v1.2.0; the model was
not trained again.

## 2. Public-Release Decisions (Owner, 2026-12-31)

| Question           | Decision                                     | Status  |
| ------------------ | -------------------------------------------- | ------- |
| Leaderboard metric | Both round reached and total threat defeated | Decided |
| Profile statistics | Best round, threat defeated, wins/strategy   | Decided |
| Save / resume      | Next round; no mid-round; restart round only | Decided |

Tracked Admiral strategies for wins: Swarm, Crossfire, Hammer and anvil,
Siege, Elite strike, Ambush, Flagship.

## 3. Backend Rollout Checklist (Behind Admin Gate)

Once the three rules above are decided:

1. Add a D1 migration for LemNet scores and stats (keep tables empty until
   public launch).
2. Add Worker routes gated by the existing admin/role check.
3. Add a single feature flag to open the mode to all registered players after
   the trained Admiral passes Section 1.
