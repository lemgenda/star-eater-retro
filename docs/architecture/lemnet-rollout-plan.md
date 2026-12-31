# LemNet Admiral Rollout Plan

Prepares LemNet for promotion from admin-only testing to public release once
the trained Admiral model beats the fixed-rules Admiral.

## 1. Baseline vs. Trained Model Comparison

Record the baseline from the fixed-rules Admiral before evaluating any trained
checkpoint:

| Metric             | Baseline | Trained | Pass Bar         |
| ------------------ | -------- | ------- | ---------------- |
| Mean round reached | Pending  | TBD     | Lower than base  |
| Win rate (R10+)    | Pending  | TBD     | Lower than base  |
| Damage / round     | Pending  | TBD     | Higher than base |
| Strategy diversity | Pending  | TBD     | Uses all 7       |
| Invalid orders     | 0        | TBD     | 0                |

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
