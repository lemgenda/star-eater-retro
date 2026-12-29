# Documentation Index

Where each subject is decided. When two documents disagree, the one named here
is right; for values already in the game, `data/*.json` and the code are right.

## Sources of truth

- **Game rules, modes, owner decisions:**
  [game design specification](game-design-spec.md).
- **What is next, and open owner decisions:**
  [implementation plan](implementation-plan.md), with test evidence in the
  [completion report](tracking/completion-report.md).
- **How each style must look, invariants, protected files:**
  [style contract](architecture/style-contract.md).
- **Ship layers and mounts:**
  [modular ship](architecture/modular-ship.md) and
  [ship workbench](architecture/ship-workbench.md).
- **Accounts:** [design](accounts-design.md) and
  [owner setup steps](accounts-setup.md).
- **Hosting and deployment:** [hosting guide](hosting-lemgenda.md).
- **Assets:** [asset documents](assets/README.md). The file list is
  `assets/asset-manifest.json`; origin and licence are in
  [asset licensing](assets/asset-licensing.md).
- **Upgrades, spawns and systems:** [tracking manifests](tracking/README.md),
  checked against the data by a test.
- **Audits before version 1.0:**
  [code](audits/01-code-architecture-audit.md),
  [logic and balance](audits/04-logic-mechanics-balance-audit.md).

## Seasonal events

- [Santa Season 2026/27](events/santa-season-2026.md): rules, calendar and
  decisions of Santa Adventure.

## Approved design record

It is not rewritten to follow the code. A dated note is added when the code
departs from it on purpose.

- [Survival evolution design](endless-evolution-design.md)

## History

Finished and replaced documents are deleted, not archived; git keeps them. The
commit `43ae047` (v0.61.0) holds the last versions of:

- the completion checklist and the project handover, replaced by the
  implementation plan and the style contract;
- `docs/archive/`, with the record of pull requests 52 to 170 and the first
  comparison of game and sandbox;
- the modular ship prompt pack and its closing report, whose decisions are in
  the game design specification, Section 20.10;
- the project audit of 2026-12-13, whose findings are all fixed or decided;
- the TypeScript implementation and migration guide, finished in December 2026;
- the style asset audit, the style asset matrix and the asset briefs.

## Maintenance rules

1. Keep branch names, commit ids, pull request states, test results and asset
   counts in one dated status document, not in several.
2. Keep design intent apart from implementation status. A design document says a
   feature is built only when code and tests confirm it.
3. Data files, manifests and source code outrank numbers typed by hand.
4. Merge overlapping guidance into the document named above. Before removing a
   document, check the links to it and keep its unique decisions.
5. Unknown origin or licence of an asset is never clearance.
