# Documentation Index

Last audited: 2026-12-20. This directory is the maintained project
documentation; use the authority rules below to avoid treating historical
snapshots as current instructions.

## Sources of truth

<!-- markdownlint-disable MD013 MD060 -->
| Subject | Authoritative source | Rule |
|---|---|---|
| Game rules, progression, modes and owner decisions | [Game design specification](game-design-spec.md) | Canonical design baseline. Runtime data and code take precedence for values already implemented. |
| Current ship architecture, visual-style contracts and active ship-audit sequence | [Ship architecture handover](SHIP-ARCHITECTURE-HANDOVER.md) | Single current ship workstream/status document. Its live branch/PR status must be refreshed before acting on it. |
| Runtime configuration and TypeScript migration architecture | [TypeScript implementation guide](ts-implementation-guide.md) | Implementation reference; verify examples and paths against current source before copying. |
| Account product/security design | [Accounts design](accounts-design.md) | Design decisions and account behavior. |
| Owner-only account/deployment setup | [Accounts setup](accounts-setup.md) and [hosting guide](hosting-lemgenda.md) | Operational procedures; verify provider UI and credentials independently. |
| Asset file inventory | [Asset manifest](assets/asset-manifest.json) | File-level inventory. assets/images/ in the repository is the image source of truth. |
| Asset provenance/licensing | [Asset licensing](assets/asset-licensing.md) | Unknown provenance is not clearance. |
| Asset generation requests | [Asset generation briefs](assets/asset-generation-briefs.md) | Apply only briefs consistent with the owner-approved style contracts in the ship handover. |
| Measured gameplay tracking | [Tracking manifests](tracking/README.md) | Data/code are authoritative; manifests are explanatory snapshots and must be checked against current data. |
<!-- markdownlint-enable MD013 MD060 -->

## Current work

- [Ship architecture handover](SHIP-ARCHITECTURE-HANDOVER.md) controls
  ship-audit sequencing, but its embedded Git refs and CI evidence are
  historical until reverified against GitHub.
- [Documentation audit and consolidation plan](DOCUMENTATION-AUDIT.md) records
  the disposition of every item under this directory and the remaining
  cleanup.

## Document maintenance rules

1. Do not copy volatile branch names, commit SHAs, PR states, workflow
   results, asset counts or byte totals into multiple documents. Keep them in
   one current status record and date them.
2. Keep design intent separate from implementation status. A design document
   must not claim a feature is implemented unless code/tests confirm it.
3. Data files, registries, generated manifests and runtime source outrank
   manually maintained numeric summaries.
4. Historical handovers and prompt packs are not active implementation
   instructions once their stages have been completed or superseded.
5. Merge overlapping guidance into the authoritative document; remove
   superseded documents after checking inbound links and preserving unique
   decisions.
6. Every retained document must state its scope, authority and update trigger
   where ambiguity is possible.
7. Update links and run Markdown/link/lint checks after moving or deleting
   files.
