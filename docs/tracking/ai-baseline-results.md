# AI Baseline Results

Tracks baseline and candidate checkpoint scores for Wingmen, LemNet Admiral,
and Autopilot. Update this file whenever a training round completes.

## 1. Wingmen (Survival Roles 7, 8, 9)

| Role          | Mode  | Damage / min | Uptime | Shield Saved | Status   |
| ------------- | ----- | ------------ | ------ | ------------ | -------- |
| Berserker (7) | Rules | TBD          | TBD    | TBD          | Baseline |
| Sentinel (8)  | Rules | TBD          | TBD    | TBD          | Baseline |
| Pirate (9)    | Rules | TBD          | TBD    | TBD          | Baseline |

## 2. LemNet Admiral

| Run         | Round       | Win (R10+)  | Dmg / Round | Status   |
| ----------- | ----------- | ----------- | ----------- | -------- |
| Rules       | TBD         | TBD         | TBD         | Baseline |
| R1 (ep 200) | 25.0        | 1.0         | 0.9484      | Recorded |
| R1 (ep 114) | 25.0        | 1.0         | 0.4833      | Best rew |

Round 1 notes (`stage2_buyer_vs_rules_commander`, 200 epochs):

- Epoch 200 `MeanEpisodeReward`: `8.7385` (`Buyer=8.8308`,
  `Commander=8.6462`), `BudgetSavedPct=1.7%`.
- Epoch 114 best `MeanEpisodeReward`: `8.895`, `BudgetSavedPct=2.11%`.
- Exported ONNX: `admiral_buyer.onnx` (`0.74 MB`),
  `admiral_commander.onnx` (`1.71 MB`).

## 3. Autopilot

| Run                 | Campaign End | Survival Time | Hits / min | Status   |
| ------------------- | ------------ | ------------- | ---------- | -------- |
| Fixed-rules default | TBD          | TBD           | TBD        | Baseline |
