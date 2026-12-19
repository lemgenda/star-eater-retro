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
| Generic style assets | 49 direct style files | 32 direct WebP files, currently active but legacy/non-compliant | 0 direct files in generic registry |
| Ship hull/components | Canvas pixel-art layers | Generated SVG hull plus canvas-painted attached modules; violates SVG/CSS-only contract | Six top-down WebP sheets loaded by production and sandbox |
| Enemies and bosses | Pixel-art canvas sprites | Legacy WebP sprites still loaded; replace with Iconify SVG/CSS | Nested assets exist but are not yet mapped by generic registry or a verified specialized loader |
| Projectiles and major effects | Canvas/code pixel art | Canvas/code paths remain; migrate to CSS/code or SVG as approved | Nested projectile/effect assets exist; map major effects to prepared WebP images |
| Small transient effects | Canvas/code pixel art | CSS/code-generated | CSS/code-generated allowed |
| HUD | Production HUD is DOM-driven; canvas-first requirement remains open | HTML/CSS with SVG icon files; replace raster object art with Iconify/CSS | Production HUD remains DOM-driven; nested prepared HUD images are not yet wired |
| Background | Canvas/code pixel-grid and starfield | CSS starfield and code grid | Seventeen nested background files exist but are not yet wired |

## Futuristic Nested Pack

The nested directory contains 108 files and 65.76 MiB: 17 backgrounds,
17 HUD/radar and supporting-extra files, and 74 ship/enemy/boss/projectile/
effect files. Six player top-down sheets are active in both runtimes; the
other 102 entries are 101 pending runtime mapping and one exact duplicate.
All 108 need creator/source/licence confirmation. The legacy 1.5 MiB budget
is exceeded and requires an owner decision or measured compression plan.

The six active sheets are Comet, Hunter, Shadow, Striker, Thunder and
seasonal Santa. Each sheet has ten visual tiers and six rows: hull, shield,
engine, projectile weapon, beam weapon and ion core. Production and sandbox
resolve the same canonical paths through `data/ship-appearance.json`.

## Replacement and Review Rules

- Do not generate new Modern raster assets. Replace the 32 legacy Modern
  WebP consumers with Iconify SVG or pure CSS.
- Keep Retro canvas-first and move HUD presentation to canvas where practical;
  preserve accessible HTML controls and labels.
- Map Futuristic HUD images to every button, meter, counter, panel and modal
  control before claiming HUD coverage.
- Map each nested Futuristic enemy, boss, projectile, effect and background
  file to a runtime consumer or explicitly classify it as unused.
- Review browser screenshots and actual loading/fallback behavior before
  declaring any style complete.
