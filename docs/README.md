# Documentation Index

Where each subject is decided. When two documents disagree, the one named here
is right; for values already in the game, `data/*.json` and the code are right.

## Sources of truth

- **Game rules, modes, owner decisions:**
  [game design specification](game-design-spec.md).
- **What is finished and what is next:**
  [completion checklist](MODULAR-SHIP-PROJECT-COMPLETION-CHECKLIST.md), with
  test evidence in the [completion report](tracking/completion-report.md).
- **Branches, open pull requests, open owner decisions:**
  [ship architecture handover](SHIP-ARCHITECTURE-HANDOVER.md).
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

## Planned, not built

- [Santa Season 2026/27](events/santa-season-2026.md): event design with open
  owner decisions.

## Approved design records

These are not rewritten to follow the code. A dated note is added when the code
departs from them on purpose.

- [TypeScript implementation guide](ts-implementation-guide.md)
- [Endless evolution design](endless-evolution-design.md)

## History

- [Modular ship prompt pack](modular-ship-prompt-pack.md)
- `archive/`: earlier checklists, handovers and gap lists. They are not
  instructions.

## Maintenance rules

1. Keep branch names, commit ids, pull request states, test results and asset
   counts in one dated status document, not in several.
2. Keep design intent apart from implementation status. A design document says a
   feature is built only when code and tests confirm it.
3. Data files, manifests and source code outrank numbers typed by hand.
4. Merge overlapping guidance into the document named above. Before removing a
   document, check the links to it and keep its unique decisions.
5. Unknown origin or licence of an asset is never clearance.
