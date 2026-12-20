# Style Asset Matrix

This document records the owner-approved visual contracts and the current
runtime state. Asset presence is not proof of integration or visual parity.
The production and sandbox paths must both be checked before a style is
signed off.

## Current implementation state

- **Retro:** The game world uses a 2-unit pixel grid and canvas drawing for
  ships, shots, beams, exhaust, shields, aura, particles and the background
  grid. The 49 generic registry sprites are drawn at their intended pixel
  scale. The production HUD remains DOM-driven, with HTML/CSS presentation;
  this does not yet meet the canvas-first HUD requirement.
- **Modern:** The generic registry no longer loads the 32 legacy WebP sprites
  from `assets/images/styles/modern/`; those files are marked for review and
  runtime objects resolve to vector base SVGs. The production ship path still
  uses a custom hull SVG and canvas module painters, so the complete
  Iconify-SVG-or-pure-CSS-only contract remains open.
- **Futuristic:** Production and sandbox load the six 10×6 player/Xmas chassis
  sheets from `assets/images/styles/futuristic/ships/`. The generic registry
  maps five boss and 16 enemy WebP sprites to their logical IDs. The other
  134 nested images are not integrated. They include 73 VFX/weapon/effect
  images, 27 background/environment assets, 25 collectable assets and nine
  HUD/UI atlases. The HUD atlases have
  confirmed dimensions,
  alpha channels and broad roles, but no coordinate maps or runtime slices.
  Generic projectiles and collectables still fall back to base SVGs.

The 49 former top-level Futuristic logical-ID sprites were removed in commit
`60775342`. The current Futuristic registry has 21 style-owned sprites.
The asset manifest records 161 nested Futuristic files: 27 are marked
active (six player/Xmas chassis sheets and 21 boss/enemy sprites), while
134 are marked needs_review. The active label records a source mapping; it
does not by itself prove visual parity or final sign-off.

## Owner-approved visual contracts

### Retro 8-bit — Galaga reference

- Ship sprites, game objects and effects use canvas-drawn pixel art.
- The arena and sprites share the low-resolution pixel grid.
- HUD visuals should be drawn directly on canvas as much as practical.
- HTML/CSS remains appropriate for accessibility, input handling and layout.
- Dialogs and typography retain a pixelated arcade aesthetic.
- Animations and cut-scenes remain gameplay-like.

### Modern 2D — Nova Drift reference

- Every ship component and game object uses Iconify SVG or pure CSS.
- No additional raster image assets or image-sheet effects are permitted.
- Effects use HTML/CSS or code-generated presentation.
- HUD uses HTML/CSS with clean Iconify SVG icons.
- Use sharp geometry and solid colours; avoid gradients.
- Animations and cut-scenes remain gameplay-like.

### Futuristic 3D — AstroMenace reference

- Ship components and game objects use prepared WebP image-sheet sprites.
- Major and complex effects use prepared WebP image-sheet sprites.
- Small transient effects may use CSS or code-generated effects.
- Every HUD element uses prepared image elements, including buttons, meters,
  counters, panels and modal controls.
- Dialogs use prepared image backgrounds and futuristic typography.
- Animations and cut-scenes remain gameplay-like.

## Asset matrix

- **Player hull and decal**
  - Retro: canvas pixel art on the shared pixel grid.
  - Modern: Iconify SVG or pure CSS; current legacy WebP path is non-compliant.
  - Futuristic: six prepared WebP chassis sheets are loaded in both runtimes.

- **Ship layers**
  - Retro: canvas pixel art.
  - Modern: Iconify SVG or pure CSS; current canvas module painters are
    non-compliant.
  - Futuristic: six sheet rows cover engine, weapons, hull, Ion Core, decal
    and shield; missing-sheet shield fallback now uses the shared canvas
    painter in production and sandbox.

- **Enemies and bosses**
  - Retro: canvas pixel art.
  - Modern: vector base SVG fallback is active. Remaining ship/effect
    canvas painters still violate the contract.
  - Futuristic: five boss and 16 enemy WebP sprites are mapped to logical IDs;
    browser-rendered colour-family review remains pending.

- **Projectiles and collectables**
  - Retro: canvas pixel art.
  - Modern: Iconify SVG or pure CSS.
  - Futuristic: no nested generic replacements are mapped yet; base SVG
    fallbacks remain. Separate player/enemy projectile VFX sheets are present
    but not integrated.

- **Achievement badges**
  - Retro: retain the project-drawn pixel badges.
  - Modern: use Iconify SVG or CSS presentation.
  - Futuristic: use prepared image elements where the HUD/menu contract
    requires them; verify the existing badge icon set separately.

- **HUD, controls and dialogs**
  - Retro: canvas-first HUD; current DOM-driven HUD needs review and migration.
  - Modern: HTML/CSS with Iconify SVG icons; no raster HUD images.
  - Futuristic: nine PNG atlases are inventoried (16.71 MiB) but not
    integrated. The gameplay atlas separates empty frames and fill overlays;
    labeled sheets are references only. Coordinate maps and CSS/DOM slices
    are still required.

- **Background**
  - Retro: canvas pixel grid and code-drawn starfield.
  - Modern: CSS or code-generated presentation; no raster images.
  - Futuristic: 11 nested background and spawnable-object images are present
    but not integrated.

- **Shots, beams and effects**
  - Retro: canvas pixel art.
  - Modern: CSS or code-generated effects; no image sheets or canvas painters.
  - Futuristic: 52 nested boss/enemy/player/explosion/beam/seasonal VFX
    images are present
    but not integrated. Small transient CSS/code effects remain allowed.

- **Exhaust, shield and aura**
  - Retro: canvas pixel art.
  - Modern: pure CSS or Iconify SVG; current canvas painters are non-compliant.
  - Futuristic: chassis sheet rows are integrated; remaining VFX and full
    production/sandbox visual parity are open.

- **Typography and audio**
  - Retro: pixel font and synthesised chip-style sound patches.
  - Modern: Exo 2 and the existing sound system.
  - Futuristic: Exo 2 and the existing sound system.
  - Music is synthesised in code for all three styles.

## Shared rules

- Enemy colour families (teal, silver, blue and pink) remain meaningful and
  must match `data/enemies.json`.
- Hitboxes come from gameplay data, never from art dimensions.
- HUD text keeps 4.5:1 contrast and HUD graphics 3:1 contrast.
- Reduced-motion preferences and the three-flashes-per-second limit apply.
- Ship parts in one style share one scale, camera angle and mount table.
- A style is not complete until production and sandbox outputs have been
  compared in a browser at representative viewport sizes.
