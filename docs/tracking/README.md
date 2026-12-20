# Tracking

Audit results and explanatory manifests for gameplay systems. The runtime
source, registries and data files in data/ remain authoritative; these
documents are secondary references and must be reconciled whenever those
sources change.

<!-- markdownlint-disable MD013 MD060 -->
| Document | Scope | Authority |
|---|---|---|
| project-audit.md | Historical project audit, findings and UX proposals | Historical snapshot, not a current defect list |
| upgrades-manifest.md | Player upgrades and mastery behavior by mode | Derived from current data and registries; validate before use |
| spawns-manifest.md | Item spawns, rarity, intervals and benefits | Derived from current data and spawn rules; validate before use |
| systems-manifest.md | Modes, progression, bosses, saves, achievements and tracked systems | Derived from current data and systems; validate before use |
<!-- markdownlint-enable MD013 MD060 -->

## Maintenance

- Treat values in data/*.json and runtime registries as the source of truth.
- Update the relevant manifest in the same change when data, pickup effects,
  spawn rules, reward IDs, mastery sources, perks, statistics or hangar
  profile behavior changes.
- Run tests/unit/tracking-manifests.test.ts after changing the manifests or
  the data/registries they describe.
- The test protects selected IDs and spawn-table fields; it does not prove
  every prose description, formula, benefit or measured balance value.
- Recheck measured values when spawn timing or level pacing changes. The
  historical measurement method is documented in project-audit.md Section 1.
- Do not use the former modular-ship-handover.md as current status; ship
  architecture and active workstream status belong in
  ../SHIP-ARCHITECTURE-HANDOVER.md.
