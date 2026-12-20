<!-- markdownlint-disable MD013 MD060 -->

# Style Asset Matrix

This matrix records the owner-approved presentation contracts and the
current implementation state. A file's presence in the repository does
not prove that it is loaded or visually compliant.

## Owner-Approved Style Contracts

| Style | Required rendering technology | HUD and effects |
| --- | --- | --- |
| Retro 8-bit | Pixel art drawn/rendered on canvas; canvas-first presentation | HUD drawn directly on canvas as much as practical; HTML/CSS only for accessibility, input and layout |
| Modern 2D | Iconify SVG or pure CSS for every game object and ship component; no additional raster images | HTML/CSS HUD with sharp Iconify icons; effects CSS/code-generated; solid colours, no gradients |
| Futuristic 3D | Prepared WebP image-sheet sprites for ship components, game objects and major effects | Prepared image elements for every HUD element; small transient effects may use CSS/code |

These are three distinct rendering technologies, not colour themes.

## Current Runtime and Asset State

| Area | Retro | Modern | Futuristic |
| --- | --- | --- | --- |
| Generic style assets | 49 direct style files | 32 direct WebP files, currently active but legacy/non-compliant | 44 mapped nested IDs: 21 enemy/boss sprites and 23 standard collectables |
| Ship hull/components | Canvas pixel-art layers | Generated SVG hull plus canvas-painted attached modules; violates SVG/CSS-only contract | Six top-down WebP sheets loaded by production and sandbox |
| Enemies and bosses | Pixel-art canvas sprites | Legacy WebP sprites still loaded; replace with Iconify SVG/CSS | 16 enemy variants and five boss sprites mapped; top-down orientation and authored faction colours preserved |
| Projectiles and major effects | Canvas/code pixel art | Canvas/code paths remain; migrate to CSS/code or SVG as approved | Gameplay projectiles still use base sprite fallbacks; nested projectile and major VFX sheets remain pending |
| Small transient effects | Canvas/code pixel art | CSS/code-generated | CSS/code-generated allowed |
| HUD | Production HUD is DOM-driven; canvas-first requirement remains open | HTML/CSS with SVG icon files; replace raster object art with Iconify/CSS | Primary frame atlas, topbar controls and dialog frame are wired behind semantic DOM; fills, cooldowns, power buttons and general modal controls remain open |
| Background | Canvas/code pixel-grid and starfield | CSS starfield and code grid | Randomized six-tile per-level compositor wired; Stars are mandatory, Gas and Galaxy Objects each occupy 1–6 tiles |

## Futuristic Nested Pack

The nested directory contains 155 files and 67.57 MiB: 42 background/
environment assets, 23 standard collectables, eight extras, nine HUD atlases
and 73 ship/enemy/boss/effect assets. Six player top-down sheets are active in
both runtimes; 16 enemy variants, five boss hulls, 23 standard collectables,
25 tiled background layers and two spawnable-object atlases are mapped.
Fifty-eight files remain under runtime review; 20 legacy backgrounds/superseded VFX paths are marked unused. All 155 still need
creator/source/licence confirmation. The legacy 1.5 MiB budget is exceeded
and requires an owner decision or measured compression plan.

The six active sheets are Comet, Hunter, Shadow, Striker, Thunder and
seasonal Santa. Each sheet has ten visual tiers and six rows: hull, shield,
engine, projectile weapon, beam weapon and ion core. Production and sandbox
resolve the same canonical paths through `data/ship-appearance.json`.
The two seasonal-only Futuristic collectables are excluded from the standard
collectable registry until their event rules are approved.

## Replacement and Review Rules

- Do not generate new Modern raster assets. Replace the 32 legacy Modern
  WebP consumers with Iconify SVG or pure CSS.
- Keep Retro canvas-first and move HUD presentation to canvas where practical;
  preserve accessible HTML controls and labels.
- Map Futuristic HUD images to every button, meter, counter, panel and modal
  control before claiming HUD coverage.
- Complete the remaining Futuristic HUD fills, cooldown rings, power buttons
  and general modal controls; map remaining VFX/extras to consumers or
  explicitly classify them as unused.
- Review browser screenshots and actual loading/fallback behavior before
  declaring any style complete.
