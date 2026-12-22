<!-- markdownlint-disable MD013 -->

# Futuristic Theme — Remaining Work and Owner Inputs

**Branch:** `audit/a1-runtime-completion`  
**PR:** #173 (keep draft until acceptance gates pass)  
**Status baseline:** CI was green on `c0b69a1`; subsequent documentation update records the owner's AI-audio statement. Re-run CI after all implementation changes. This document is a work queue, not a completion claim.

## Work the implementation can complete

- [ ] Finish the Futuristic HUD atlas runtime integration: use the correct existing atlas elements for power-up states, weapon/power cooldown indicators, radar/shield status and ammunition/lives/stars presentation. Preserve the semantic DOM as the source of truth and retain keyboard/screen-reader operation.
- [ ] Audit every atlas source rectangle against the actual source PNG pixel bounds. Replace provisional rectangles and unverified dialog nine-slice insets with measured coordinates. Add tests for source bounds and scaling.
- [ ] Trace the 84 Futuristic assets currently marked `needs_review` through runtime registries, configuration, presenters, CSS, sandbox and dynamic path construction. Mark assets active, intentionally deferred, or unused only with evidence; do not infer unused from an empty `usageReferences` array.
- [ ] Map approved Futuristic projectile and major-effect assets to runtime consumers where the art's frame layout and gameplay readability are suitable. Preserve readable colour families and fallback behavior.
- [ ] Complete production/sandbox parity coverage for every supported ship design, ship layer, upgrade rank, weapon state, shield state, viewport breakpoint and relevant display scale.
- [ ] Complete browser visual regression review for all six player sheets: orientation/nose direction, centering, hull mounts, shield/engine layers, projectile/beam mounts, tier transitions and animation/frame selection.
- [ ] Validate loading cost and memory for the nested Futuristic pack. Produce measured bundle/network/decode results before proposing compression or a revised asset budget.
- [ ] Finish automated accessibility checks for the Futuristic HUD and dialogs, then document manual keyboard and screen-reader verification.
- [ ] Resolve the explicit TODO in `tests/unit/futuristic-style.test.ts` and ensure it asserts a real measured performance/budget contract rather than a placeholder.
- [ ] Re-run manifest integrity, asset-consumer tests, unit tests, browser tests, sandbox parity, lint/type checks and both push/PR workflows on the final head.

## Owner inputs required

- [ ] Supply the approved `Futuristic3D.jpg` reference (the art-direction document says it has not been supplied), or confirm that `references/futuristic-style-sheet.jpg` is the sole authoritative reference.
- [ ] Review and approve the six player ship sheets in-game and in the sandbox. Report any incorrect nose direction, mount alignment, scale, layer offset, tier progression or frame animation.
- [ ] Confirm the target performance budget for the current 161-file nested pack (the documented legacy 1.5 MiB budget belongs to the old 49-file pack and is not applicable without a new decision).
- [ ] For image assets, identify the creator/source for each batch and whether it was AI-generated, hand-authored, or obtained from a third party. For AI-generated images, provide service/model, generation date, account/plan and applicable commercial-use terms; retain prompts/receipts/terms where possible. For third-party assets, provide source URLs and licence/attribution requirements.
- [ ] Confirm whether the seasonal `nick_changer_token`, `present`, Santa ship and Xmas projectile/VFX assets are approved for the current release or must remain disabled/deferred.
- [ ] Review any assets proposed for removal/replacement after the runtime-consumer audit; no image files should be deleted merely because a static search did not find a reference.

## Audio rights information supplied by owner

The owner states that **all game sounds are AI-generated**. This is recorded in `docs/assets/futuristic-art-direction.md` as an owner-provided provenance statement. It does not by itself prove commercial-use permission or exclusive ownership. To close the audio rights record, provide the generating service/model, generation date, account/plan and applicable terms/version (or archived copy of the terms). This audio statement does not establish image provenance.

## Completion gates

1. No unresolved runtime or visual defects in the Futuristic HUD, ships, projectiles, effects or dialogs.
2. All intended assets have an evidence-backed disposition and source/licence record; deferred seasonal assets are explicitly gated.
3. Production and sandbox parity tests pass across the supported matrix.
4. Performance budget is owner-approved and measured.
5. Automated checks and browser workflows pass on the exact final PR head; manual visual/accessibility sign-off is recorded.
6. PR #173 is reviewed and only then converted from draft. Do not merge automatically.
