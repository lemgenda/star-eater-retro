# Documentation Audit and Consolidation

**Audit date:** 2026-12-20  
**Audit base:** main at cad06fdd47573e71087057bfc48bbdbbcb38e337  
**Cleanup branch:** docs/audit-consolidation-2026-12  
**Scope:** every tracked file under docs/, including nested directories. This
is a repository-content audit, not a claim that every implementation statement
has been re-proven against runtime behavior.

## Findings requiring correction

1. **Conflicting live-state snapshots.** The ship handover's opening and
   next-session section name old main, A1 branch and PR heads. Live GitHub
   state at audit time is main cad06fdd47573e71087057bfc48bbdbbcb38e337; PR
   #173 is open/draft from audit/a1-runtime-completion at
   bf87d6ae39fa427f0fb978a51c406ce6c5a621f5, based on an older main SHA and
   reported non-mergeable/dirty. Do not use the handover's old branch/head/CI
   details as live status.
2. **Asset-count drift.** assets/README.md, asset-gaps.md, asset-usage-map.md,
   modern-style-audit.md, the root completion checklist and the ship handover
   contain different historical inventory baselines (including 325, 375 and
   479). The current repository tree and manifest have been compared: 479
   tracked asset files and 479 manifest entries, with no missing or extra
   paths and four stale byte sizes. The nested Futuristic subtree contains 161
   files (27 active, 134 needs_review). assets/images/ is the image source of
   truth.
3. **Superseded status in historical handover.**
   tracking/modular-ship-handover.md says Stage 13 is awaiting final
   review/merge and describes a previous branch snapshot. It is not a current
   work instruction and is superseded by the current ship handover and the
   merged PR history.
4. **Architecture placeholder wording.** architecture/modular-ship.md calls
   mounts placeholders awaiting owner approval, while the ship handover
   describes the shared mount architecture and owner-approved visual
   contracts. Reconcile this file with the actual current mount tables and
   code before it is used as an implementation contract.
5. **Overlapping asset documents.** asset-gaps.md, asset-usage-map.md,
   style-asset-matrix.md and modern-style-audit.md repeat runtime coverage and
   integration status. Their roles should be reduced to (a) one current
   style/runtime matrix, (b) one asset usage/provenance guide, and (c) a short
   unresolved-gap list. Historical audit narratives should not be mistaken for
   current gaps.
6. **Design versus implementation ambiguity.** endless-evolution-design.md,
   game-design-spec.md, modular-ship-prompt-pack.md, the tracking manifests
   and the ship handover overlap. The game design spec is the canonical design
   baseline; the prompt pack is historical stage context; the ship handover is
   the current ship implementation/status authority. The other documents must
   link to those authorities rather than redefine status.

## File-by-file disposition

<!-- markdownlint-disable MD013 MD060 -->
| File | Disposition | Required action |
|---|---|---|
| MODULAR-SHIP-PROJECT-COMPLETION-CHECKLIST.md | Removed | Its owner decisions, art/licensing backlog and release gates are consolidated in Section 4/P5 of SHIP-ARCHITECTURE-HANDOVER.md. |
| SHIP-ARCHITECTURE-HANDOVER.md | Retain as ship SSOT | Correct the stale current-main/PR/branch/CI snapshot and remove contradictory next-session instructions. Keep historical PR evidence clearly historical. |
| accounts-design.md | Retain | Canonical account design; verify implemented-phase claims against current server code and migrations before future changes. |
| accounts-setup.md | Retain | Distinct owner-only setup procedure; update only when hosting/email/Worker setup changes. |
| architecture/modular-ship.md | Retain, rewrite | Remove obsolete placeholder/approval wording after verifying mount tables and layer implementation. Link to ship SSOT. |
| architecture/ship-workbench.md | Retain | Focused configuration contract; verify schema names against current exported/imported configuration. |
| assets/README.md | Retain, regenerate | Inventory overview; generated counts and totals must be calculated from the manifest and repository tree. |
| assets/asset-catalogue.md | Retain, regenerate | Generated detailed catalogue; do not hand-edit totals independently of generator. |
| assets/asset-gaps.md | Removed | Its non-duplicated current gap categories were transferred to style-asset-matrix.md and asset-usage-map.md; obsolete inventory/provenance counts were discarded. |
| assets/asset-generation-briefs.md | Retain, curate | Preserve owner art requests; remove/label superseded briefs and enforce the approved style contract. |
| assets/asset-licensing.md | Retain, refresh | Preserve provenance evidence and unresolved owner decisions; reconcile file counts and source references. |
| assets/asset-manifest.json | Retain, regenerate/validate | File-level inventory; validate every path and byte size against Git tree. |
| assets/asset-usage-map.md | Merge then remove | Merge verified usage facts into the canonical style/runtime matrix or asset guide. |
| assets/futuristic-art-direction.md | Merge then remove | Fold still-valid art-direction constraints into the style matrix and active generation briefs. |
| assets/modern-style-audit.md | Removed | Its earlier asset-base counts and background claims were stale; current style/runtime facts are in style-asset-matrix.md and asset-usage-map.md. |
| assets/references/README.md | Retain | Documents non-runtime reference images and their provenance; verify file metadata when reference assets change. |
| assets/style-asset-matrix.md | Retain as canonical style matrix | Refresh implementation status from current source and branch evidence; absorb verified content from gaps/usage/style audits. |
| endless-evolution-design.md | Retain, reconcile | Preserve detailed design history; correct the blanket “nothing implemented” status and defer to game-design-spec for current canonical rules. |
| game-design-spec.md | Retain as game-design SSOT | Preserve; audit numeric statements against data/*.json when those values change. |
| hosting-lemgenda.md | Retain, verify | Operational deployment instructions; check routes, mailbox and Worker commands against current deployment configuration. |
| modular-ship-prompt-pack.md | Retain as historical design record, not active task list | Add a superseded notice and direct implementation work to ship SSOT. Preserve owner decisions and rationale. |
| tracking/README.md | Retain, refresh | Explain that data/code are authoritative and manifests are derived explanatory references. |
| tracking/modular-ship-handover.md | Removed | Obsolete Stage 13 handover; superseded by the ship SSOT and merged PR history. |
| tracking/project-audit.md | Retain as historical audit, label | Its v0.30.1 measurements and backlog are historical, not current defects. |
| tracking/spawns-manifest.md | Retain, validate | Reconcile against current spawn tables and registries; label data version/date. |
| tracking/systems-manifest.md | Retain, validate | Reconcile against current data and system registries; remove stale planned/not-implemented labels. |
| tracking/upgrades-manifest.md | Retain, validate | Reconcile against current upgrade data and registries; remove stale planned/not-implemented labels. |
| ts-implementation-guide.md | Retain, refresh | Useful architecture/migration reference, but toolchain and code examples must be checked against current package/config/source. |
<!-- markdownlint-enable MD013 MD060 -->

## Completed cleanup on this branch

- Added docs/README.md as the documentation index and authority guide.
- Added this audit ledger covering every file in the original 31-item docs tree.
- Removed four superseded/duplicated documents: the root modular completion
  checklist, asset-gaps.md, modern-style-audit.md and
  tracking/modular-ship-handover.md.
- Refreshed the ship handover's live A1/main checkpoint and removed stale
  next-session branch instructions.
- Corrected the Futuristic inventory from 99 to 161 files, 27 active and 134
  needs_review; refreshed licensing, usage and art-direction totals.
- Updated asset briefs to distinguish the 21 mapped boss/enemy sprites from
  unintegrated VFX, HUD, background and collectable assets.
- Added explicit historical/authority notices to the Endless design,
  architecture reference, tracking manifests, TypeScript guide and
  account/hosting runbooks.

## Consolidation target

The maintained structure should be:

- docs/README.md — navigation and authority rules.
- docs/game-design-spec.md — game design.
- docs/SHIP-ARCHITECTURE-HANDOVER.md — current ship implementation/status.
- docs/architecture/ — focused implementation contracts.
- docs/assets/style-asset-matrix.md — one current style/runtime coverage matrix.
- docs/assets/asset-licensing.md — provenance and licensing.
- docs/assets/asset-generation-briefs.md — active art briefs and clearly
  labelled historical briefs.
- docs/assets/asset-manifest.json and generated catalogue/README — inventory.
- docs/accounts-design.md, accounts-setup.md, hosting-lemgenda.md — account
  and hosting operations.
- docs/tracking/ — data-derived manifests and clearly labelled historical
  project audit.
- docs/ts-implementation-guide.md — implementation architecture reference.

## Validation still required

- Correct the four known Futuristic ion-burst byte-size mismatches (PR #174),
  regenerate the catalogue and verify the resulting totals.
- Regenerate asset README/catalogue from the validated manifest rather than
  hand-editing totals.
- Verify every Markdown relative link after document deletion or consolidation.
- Check every retained document's volatile claims (branches, PRs, commit SHAs,
  workflow IDs, dates, counts and implementation status).
- Run the repository's Markdown/lint/documentation checks and the relevant
  unit tests.
- Do not merge this documentation branch until the complete cleanup and
  exact-head CI pass.
