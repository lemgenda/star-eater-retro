# Style Asset Matrix

What each presentation style has, what the runtime actually loads, and
what remains to be integrated. The base SVG set remains a per-ID fallback.
Retro currently has 49 generic registry assets and Modern has 32. The
Futuristic generic registry currently has zero style-owned logical-ID
sprites; its 108 nested image files are a separate inventory and are not
yet wired into production or sandbox gameplay.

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

Futuristic player chassis presentation uses five standard designs
(Comet, Hunter, Shadow, Striker and Thunder) plus seasonal Santa. The
production and sandbox loaders consume separate 10-column by 6-row WebP
sheets from `sandbox/assets/player/` and `sandbox/assets/xmas/`. The 108
new nested images under `assets/images/styles/futuristic/` include ship,
enemy, boss, VFX, background, extras and HUD artwork, and the six player/Xmas chassis sheets are now loaded by production and
sandbox. The other 102 images remain unintegrated. The 49 former top-level
Futuristic logical-ID sprite files were removed in commit `60775342`; generic entities
therefore fall back to base SVGs until the nested assets are integrated.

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
  - Retro: new (pixel).
  - Modern: adapt.
  - Futuristic: fixed PNG sheet presets.
- **Ship layers (5 x 10)**
  - Retro: new; Modern: new; Futuristic: PNG sheet rows 1–6.
- **Enemies (4 shapes)**
  - Retro: new; Modern: adapt; Futuristic: 16 nested WebP variants present but not integrated; generic fallback currently uses base SVGs.
- **Bosses (5)**
  - Retro: new; Modern: adapt; Futuristic: five nested WebP boss images present but not integrated.
- **Projectiles (3)**
  - Retro: new; Modern: adapt; Futuristic: no nested generic projectile sprite replacements; base SVG fallback remains. Separate enemy/player projectile VFX sheets are present but not integrated.
- **Collectables (17 + 6)**
  - Retro: new; Modern: adapt, new 6; Futuristic: no nested collectable replacements; base SVG fallback remains.
- **Achievement badges**
  - Retro: keep; Modern: adapt; Futuristic: new.
- **HUD icons (16)**
  - Retro: adapt (pixel); Modern: keep; Futuristic: nine nested HUD images present but not integrated into the production or sandbox HUD.
- **Branding and dialogs**
  - Branding: keep in all styles; dialogs and HUD skin use CSS themes.
- **Background**
  - Retro/Modern: current CSS/canvas presentation. Futuristic: 17 nested background images present but not integrated.
- **Shots, beams, effects**
  - Retro: code; Modern: code; Futuristic: 32 nested enemy/player weapon VFX and boss VFX assets present, but not integrated; small transient CSS/code effects remain allowed.
- **Exhaust, shield, aura**
  - Retro: code (pixel); Modern: code; Futuristic: chassis sheet rows plus nested VFX inventory; integration and visual parity remain open.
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
