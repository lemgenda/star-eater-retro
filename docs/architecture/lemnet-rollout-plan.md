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

## 2. Open Public-Release Decisions (Owner)

Before removing the admin-only gate, record answers to these three rules:

| Question           | Options                                      | Status |
| ------------------ | -------------------------------------------- | ------ |
| Leaderboard metric | Round reached, threat defeated, or both      | Open   |
| Profile statistics | Best round, wins by strategy, counter-ship   | Open   |
| Save / resume      | Between rounds only, or single-session runs  | Open   |

## 3. Backend Rollout Checklist (Behind Admin Gate)

Once the three rules above are decided:

1. Add a D1 migration for LemNet scores and stats (keep tables empty until
   public launch).
2. Add Worker routes gated by the existing admin/role check.
3. Add a single feature flag to open the mode to all registered players after
   the trained Admiral passes Section 1.
