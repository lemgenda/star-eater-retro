# Style Asset Matrix

This document records the owner-approved visual contracts and the current
runtime state. Asset presence is not proof of integration or visual parity.
The production and sandbox paths must both be checked before a style is
signed off.

## Current implementation state

Checked on 2026-12-24 (v0.56.0).

- **Retro:** The game world uses a 2-unit pixel grid and canvas drawing for
  ships, shots, beams, exhaust, shields, aura and particles. Sprites come from
  the base SVG files, which `SpriteCache` turns into canvas rasters on that
  grid. A canvas layer (`retro-hud-layer.ts`) paints the HUD values over the
  semantic DOM HUD; the sandbox still uses a DOM overlay.
- **Modern:** The registry maps no raster file; objects use the base SVG files,
  but `SpriteCache` draws them as canvas rasters, not as live SVG. The hull is
  an SVG drawn on the canvas, with canvas module painters. In production an SVG
  layer paints five effects. The owner approved two of them, the purple wave and
  the boss glow. The ion ring, the transition ring and the wrecks are
  unresolved, and so is the raster boss image inside each wreck. The complete
  contract remains open.
- **Futuristic:** Production and sandbox load the six 10×6 player/Xmas chassis
  sheets. The registry maps five boss, 16 enemy and 23 collectable WebP sprites
  four boss projectiles and two explosion strips to their logical IDs; the burst
  shot falls back to its base SVG. The game HUD and dialogs use prepared images;
  the sandbox does not. The other VFX are not integrated (`asset-usage-map.md`).
- **Backgrounds:** all three styles draw WebP tiles and space objects through
  `js/modules/ui/parallax.ts`. Being loaded is not a visual review or an owner
  approval.

## Owner-approved visual contracts

The contract the owner approved on 2026-12-19 is in
`docs/SHIP-ARCHITECTURE-HANDOVER.md`, Section 2. It is the only copy. In short:
Retro is canvas pixel art with a canvas-first HUD; Modern is SVG or CSS objects
(WebP only for the approved background tiles and galaxy objects), HTML/CSS
effects and HUD, solid colours and no gradients; Futuristic is prepared WebP art
with a prepared-image HUD, and code or CSS only for small transient effects.

## Asset matrix

- **Player hull and decal**
  - Retro: canvas pixel art on the shared pixel grid.
  - Modern: Iconify SVG or pure CSS; the hull is an SVG; its canvas modules are
    non-compliant.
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
  - Modern: base SVG files are the source, drawn as canvas rasters. This and the
    remaining ship/effect canvas painters do not meet the contract yet.
  - Futuristic: five boss and 16 enemy WebP sprites are mapped to logical IDs;
    browser-rendered colour-family review remains pending.

- **Projectiles and collectables**
  - Retro: canvas pixel art.
  - Modern: Iconify SVG or pure CSS is required; today base SVG files are drawn
    as canvas rasters.
  - Futuristic: 23 collectables and four boss projectiles use prepared art. The
    burst shot is a base SVG; player and enemy projectile VFX sheets are present
    but not integrated.

- **Achievement badges**
  - Retro: retain the project-drawn pixel badges.
  - Modern: use Iconify SVG or CSS presentation.
  - Futuristic: use prepared image elements where the HUD/menu contract
    requires them; verify the existing badge icon set separately.

- **HUD, controls and dialogs**
  - Retro: canvas-first HUD; production paints the values on canvas, the sandbox
    does not yet, and visual review is open.
  - Modern: HTML/CSS with Iconify SVG icons; no raster HUD images.
  - Futuristic: 35 HUD elements and one mode icon are integrated in the game;
    owner review and the sandbox HUD are open. Five uncut sheets stay as source
    art.

- **Background**
  - Retro: the existing background is 24 WebP tiles and 18 space objects, shown
    behind the canvas. No replacement or redesign is approved
    (`asset-usage-map.md`).
  - Modern: WebP tiles and galaxy objects, an approved exception that covers no
    other Modern artwork.
  - Futuristic: 25 tiles and 18 space objects are integrated.

- **Shots, beams and effects**
  - Retro: canvas pixel art.
  - Modern: HTML/CSS effects; no image sheets or canvas painters. Five effects
    are painted in SVG in production, the rest on canvas. Only the purple wave
    and the boss glow are approved in SVG.
  - Futuristic: 67 boss/enemy/player/explosion/beam/seasonal VFX images are
    present but not integrated; four boss projectiles and the fire and plasma
    explosions are. Small transient CSS/code effects remain allowed.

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
