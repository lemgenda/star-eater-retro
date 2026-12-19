# Style Asset Matrix

What each presentation style can take from today's assets and what it
must get new (owner decision D-01: Retro is the default, and today's
art is the base of Modern). Until a style has its own file for an
asset, it falls back to today's file (Stage 2), so every style is
always complete.

Current inventory distinction (2026-12-19): Retro has 49 flat sprite
replacements and Modern has 32. The former 49-file top-level Futuristic
sprite set is no longer present. A new 108-file nested Futuristic pack is
inventoried, but is not matched by the flat `AssetRegistry` glob and has
not yet been traced to production/sandbox loaders. Do not treat inventory
presence as runtime integration. The owner-approved style contract in
`docs/SHIP-ARCHITECTURE-HANDOVER.md` supersedes conflicting legacy rows
below.

Since v0.48.0 (Stage 9) Retro is complete in code: the arena is drawn
on one 2-unit pixel grid, so drawn shots, beams, exhaust, shield, aura,
particles and the background grid are pixel art too, and its sprites are
made at their drawn size on that grid (`python render.py OUT_DIR retro`).
Dialogs and HUD use the Retro CSS theme, and sound effects are the
synth's chip patches. Still on today's art, with briefs kept: the
achievement badges (keep), the HUD icons (adapt), and the ship layer
art, which the code draws until art exists.

Since v0.49.0 (Stage 10) Modern has its own sprites for every object
that was a generic icon (player hull and decal, enemies, bosses,
projectiles, the six star and weapon collectables: 32 files,
`python render.py OUT_DIR modern`), uses Exo 2 as its UI font, and gets
rounded panels with a soft shadow. Its drawn collectables, badges,
ship layers, background and explosions keep today's art or code, with
briefs in `asset-generation-briefs.md`.

Futuristic production and sandbox currently share the configured six
canonical top-down WebP ship sheets (Comet, Hunter, Shadow, Striker,
Thunder and seasonal Santa), each with ten columns and six modular rows.
Legacy White/Black/Blue/Cherry aliases remain mapped to canonical designs.
The 108 nested Futuristic assets under `assets/images/styles/futuristic/`
are a separate pack; runtime integration and visual use remain open.

How a style gets its own art (since v0.40.0): put the file in
`assets/images/styles/<style>/` under the logical id of the asset it
replaces (`player-avatar.png` replaces `design/player-avatar.svg`).
`js/modules/render/asset-registry.ts` loads it only while that style is
active; every id without a style file keeps today's art. The style id
lives in `shared/visual-styles.ts`, and `body[data-style]` names it for
CSS tokens (`css/above-the-fold.css`). Each new file needs its manifest
entry in the same change.

Key:

- **keep:** use the file as it is.
- **adapt:** restyle the existing file.
- **new:** needs new art.
- **code:** drawn or synthesised in code; the style supplies
  parameters (colours, shapes, timing).

## Asset matrix

- **Player hull and decal**
  - Retro: canvas pixel art.
  - Modern: Iconify SVG or pure CSS.
  - Futuristic: configured WebP sheet presets.
- **Ship layers (5 x 10)**
  - Retro: canvas-drawn; Modern: Iconify SVG or pure CSS; Futuristic: WebP sheet rows 1–6.
- **Enemies (4 shapes)**
  - Retro: new; Modern: adapt; Futuristic: new.
- **Bosses (5)**
  - Retro: new; Modern: adapt; Futuristic: new.
- **Projectiles (3)**
  - Retro: new; Modern: adapt; Futuristic: new.
- **Collectables (17 + 6)**
  - Retro: new; Modern: adapt, new 6; Futuristic: new.
- **Achievement badges**
  - Retro: keep; Modern: adapt; Futuristic: new.
- **HUD and controls**
  - Retro: canvas-first, with functional DOM exceptions.
  - Modern: HTML/CSS and Iconify SVG; no gradients or extra raster images.
  - Futuristic: prepared image elements for every HUD element, button, meter, counter, panel and modal control.
- **Branding and dialogs**
  - Branding: keep in all styles; dialogs and HUD skin use CSS themes.
- **Background**
  - New in all three styles.
- **Shots, beams, effects**
  - Retro: canvas pixel art; Modern: SVG/CSS only; Futuristic: WebP sheets for major effects, CSS/code for small transient effects.
- **Exhaust, shield, aura**
  - Retro: code (pixel); Modern: code; Futuristic: code + frames.
- **UI font**
  - Retro: keep; Modern: new; Futuristic: new.
- **Sound effects (25)**
  - Retro: adapt or keep; Modern: keep; Futuristic: new or keep.
- **Music**
  - Implemented in code for all three styles.

Rules that hold in every style:

- Enemy colour families (teal, silver, blue, pink) and the colour
  rules in `data/enemies.json` stay, because colour tells the player
  what an enemy is.
- Hitboxes come from data, never from art size.
- HUD text keeps 4.5:1 contrast and HUD graphics 3:1, and reduced
  motion and the 3 flashes per second limit apply.
- Ship parts in one style share one scale, one camera angle and one
  mount table (Stage 7).
