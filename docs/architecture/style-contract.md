# Style Contract and Invariants

How the three visual styles must look, which rules of the ship architecture may
not change, and what counts as evidence. Taken word for word from the project
handover on 2026-12-24. If two documents disagree about how a style looks, this
one is right; `docs/game-design-spec.md` decides the game rules, and
`docs/implementation-plan.md` lists what is still open.

## 1. Visual-style contract, approved by the owner on 2026-12-19

These definitions are the authority for implementation, asset decisions and
visual acceptance. The reference games below communicate visual direction only;
do not copy their art or assets. All three styles retain the same
gameplay/simulation rules. They are distinct rendering and UI systems, not
interchangeable colour themes.

### Retro 8-bit — Galaga-like arcade pixel art

- **Ship, game sprites, objects and gameplay effects:** pixel-art forms drawn
  directly on canvas; no dependency on prepared hull/component sprite sheets.
- **Animation and cut-scenes:** gameplay-like, integrated with play rather than
  separate cinematic sequences.
- **HUD:** canvas-drawn as much as practical, including icons, meters, counters,
  panels and decorative UI. HTML/CSS may remain where needed for semantic
  controls, keyboard/accessibility behavior, text input or robust layout; this
  is an implementation accommodation, not the preferred visual renderer.
- **Fonts and dialogs:** retro pixelated arcade styling, including pixel-style
  icons and typography.
- **Visual reference:** Galaga.

### Modern 2D — Nova Drift-like clean vector presentation

- **Ship components, game sprites and objects:** Iconify SVG or pure CSS only.
  No additional raster or other prepared image assets (including PNG, WebP, JPEG
  or image-sheet animation frames), except the approved background files below.
- **Approved exception, confirmed by the owner on 2026-12-23:** the Modern
  background WebP tiles and galaxy objects are permitted. They are the 42 files
  in `assets/images/styles/modern/background/`. The exception covers no other
  artwork: ships, components, enemies, projectiles, collectables, effects, HUD
  and dialogs stay SVG or CSS.
- **Effects:** HTML/CSS only (including CSS animation); no canvas-drawn,
  raster-image or image-sheet effects. The owner approved two SVG deviations on
  2026-12-22: the purple wave and the boss glow. No other effect has that
  approval (`docs/implementation-plan.md`, Phase 10).
- **Animation and cut-scenes:** gameplay-like.
- **HUD and dialogs:** HTML/CSS, clean and sharp, with straight lines and solid
  colours. Gradients are not allowed.
- **Icons:** Iconify SVG or CSS equivalents; preserve each icon's meaning and
  accessible label.
- **Visual reference:** Nova Drift.

### Futuristic 3D — AstroMenace-like futuristic presentation

- **Ship components, game sprites and game objects:** prepared WebP image-sheet
  sprites.
- **Effects:** prepared WebP image sheets for major/complex effects. Small
  transient effects (for example brief muzzle flashes, impact sparks and
  shield-hit flashes) may use CSS or code-generated rendering; they do not
  require WebP sheets.
- **Animation and cut-scenes:** gameplay-like.
- **HUD:** prepared image elements are required throughout the HUD, not merely
  for backgrounds or framing. This includes buttons, meters, counters, panels
  and modal controls.
- **Fonts and dialogs:** futuristic typography and presentation, with prepared
  image elements used as backgrounds.
- **Visual reference:** AstroMenace.

### Start screen, approved by the owner on 2026-12-26

- The start screen is the cockpit of the ship in every style, with the same
  layout: Retro paints it in pixels on a canvas, Modern draws it as SVG with
  solid colours, Futuristic shows prepared pictures.
- The buttons lie inside the painted panels and follow their tilt on every
  screen size. Windows open from this screen; none of them opens another.

### Logo, approved by the owner on 2026-12-26

- Futuristic shows the picture of the owner, Modern a flat vector drawing of it
  without gradients, Retro pixels painted in code. The words are "Star Eater";
  the name of the game stays "Star Eater Retro".
- Square in the front window of the cockpit, whole and with room on every side;
  wide on the name plate. While a green window is open there is no logo.

### Windows, approved by the owner on 2026-12-26

- Every window stands in the green holoscreen, in the same layout for each style:
  pages on the left, their words on the right, the main button at the lower
  right. Retro has pixel corners and letters, Modern flat colours, Futuristic a
  glow with scan lines. The hangar of the ships keeps its own look.
- Nothing scrolls in a window at its designed sizes. A long list is cut into pages
  with arrows. On an upright phone and with large text the window is a plain
  sheet that scrolls.
- During a run the same window stands over the dimmed picture. It has no picture
  frames and no icon buttons: its buttons carry words.

### Cross-style rules

- Do not use the visual reference games as asset sources; create or license
  original project assets.
- Keep gameplay, hitboxes, damage, firing, movement, score bounds and
  progression independent of visual style.
- Dynamic gameplay state must continue to drive the correct visual state; a
  prepared image must not become a substitute for live gameplay data.
- The owner-approved exceptions above are deliberate: Retro HUD is canvas-first
  but may retain functional DOM controls; Modern has no additional image assets
  apart from its background WebP tiles and galaxy objects; Futuristic small
  transient effects may be CSS/code-generated.

## 2. Canonical Futuristic designs

- Standard designs: `comet`, `hunter`, `shadow`, `striker`, `thunder`.
- Seasonal design: `santa`.
- Legacy aliases: `white` → `hunter`, `black` → `shadow`, `blue` → `comet`,
  `cherry` → `striker`.
- Santa uses the top-down six-layer/ten-level sheet structure. Seasonal
  availability is inclusive from December 15 through January 15 and must use the
  shared availability helper.
- Do not reintroduce obsolete left/right/three-view sheet dependencies.

## 3. Six independent ship components

1. Engine
2. Shield
3. Hull / Structural Integrity
4. Projectile weapon
5. Beam weapon
6. Ion Core

Progression columns are independent. Do not conflate component visibility, rank
selection, tint, animation, or shield state.

## 4. Architecture ownership

- Shared ship-presentation contract owns layer order, visibility, tint,
  variation, animation/presentation rules and mount data.
- Shared geometry and painter helpers should be consumed by production and
  sandbox wherever possible.
- Production adapters map live progression/mastery and appearance state into the
  shared contract.
- Sandbox imports/exports the production appearance schema and workbench
  settings; it must not maintain parallel rules.
- The Modern ship is one SVG picture of its hull, engine, weapons and ion core
  from `buildModernShipPicture()`, in production and sandbox; Retro shows the
  same four ships as pixel art made from that picture
  (`js/modules/render/retro-ship-pixels.ts`), with one dark pixel round the
  ship, and `retroHull()` only until the picture is ready; Futuristic uses
  `PlayerPainter` and top-down sheets.
- Player Ion Pulse, projectile tracer and beam-segment rendering have shared
  production/sandbox helpers. Since v0.76.0 enemies, their beams, hazards,
  explosions, exhaust, HUD and background in the sandbox come from the game's
  modules too (`sandbox/game-arena.ts`, `sandbox/game-stage.ts`).

## 5. Invariants

1. Preserve all six independent component progression tracks.
2. Preserve canonical Futuristic IDs and deliberate legacy normalization; an
   unknown legacy design must not invalidate unrelated valid appearance fields.
3. Preserve player appearance/profile data and unrelated settings when importing
   or defaulting one field.
4. Keep hull and shield orientation independent.
5. Preserve complete asymmetric mount tables and point ordering through every
   persistence/import/export route.
6. Keep shared layer order and sheet-row mapping authoritative.
7. Presentation-only changes must not alter simulation, damage, firing, movement
   or progression.
8. Enforce the complete owner-approved style contract in Section 1: Retro
   canvas/pixel-art with canvas-first HUD; Modern Iconify SVG or CSS only with
   no additional images (apart from the approved background tiles and galaxy
   objects) and no gradients; Futuristic WebP-sheet ship/object art and complete
   prepared-image HUD, with CSS/code permitted for small transient effects.
9. Modern ship components and game objects must not acquire raster-image
   fallbacks. Modern decal output remains part of the shared SVG/component
   rendering; do not add a duplicate decal overlay.
10. Retro HUD implementation should use canvas wherever practical while
    retaining accessible/semantic DOM controls where functionally required.
11. Futuristic prepared-image HUD coverage includes buttons, meters, counters,
    panels and modal controls; it is not satisfied by image-backed backgrounds
    alone.
12. Shield capacity/upgrade, current shield pool, sprite opacity, CSS fallback
    thickness, geometry and compositing are distinct concerns.
13. Never treat asset existence, source-contract tests, unit tests, DOM tests,
    browser tests, screenshot/pixel-diff review and deployed-CDN smoke tests as
    interchangeable evidence.

## 6. Files to protect

`scripts/headless_bridge.mjs` and `public/models/shooter_agent_gru.onnx` belong
to the owner's training of an AI player and enemy admiral. Version 0.54.3 brings
the versions saved on the branch `claude/ai-training-snapshot` (`3d6827d`) into
the project. Do not delete either file, and replace them only with files the
owner supplies.

## 7. Evidence and completion policy

- A phase or plan item is complete only when all acceptance criteria written
  under that item are satisfied.
- A focused PR closes only its stated regression. It does not automatically
  close the broader audit item containing it.
- Unit tests and draw-call assertions prove selected runtime outputs, not
  browser-rendered appearance.
- DOM/source-contract tests prove source integration/structure, not actual
  canvas pixels.
- Playwright browser tests prove only the states, sizes, presets and
  interactions they actually exercise.
- Visual sign-off requires reviewing actual rendered game and sandbox output.
  Screenshot/pixel-diff evidence must be identified separately from visual
  judgement.
- Deployment workflow success proves the workflow completed on the recorded
  commit; it does not by itself prove CDN cache behavior or every production
  asset URL.
- If the design specification is silent (notably same-target overlap stacking
  for dual wing beams), record the decision as unresolved. Do not invent
  gameplay semantics.
