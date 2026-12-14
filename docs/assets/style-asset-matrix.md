# Style Asset Matrix

What each presentation style can take from today's assets and what it
must get new (owner decision D-01: Retro is the default, and today's
art is the base of Modern). Until a style has its own file for an
asset, it falls back to today's file (Stage 2), so every style is
always complete.

Since v0.41.0 Retro and Futuristic have their own sprites for the
player hull and decal, enemies, bosses, projectiles and collectables
(made by `tooling/sprite-art/`, see `README.md`); the rows below show
what each style needed before that.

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

Since v0.50.0 (Stage 11) Futuristic follows
`futuristic-art-direction.md`: its 49 pre-rendered sprites stay (672
KiB of a 1.5 MiB budget, loaded only when an Ace shows the style), its
UI uses Exo 2 with near-square panels and a cyan edge glow, and the
starfield is dimmed to 40 % so no star reaches projectile brightness.
Its ship layers, explosions, skill effects and background are briefs
F-1 to F-6.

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

| Asset group           | Retro         | Modern       | Futuristic    |
| --------------------- | ------------- | ------------ | ------------- |
| Player hull and decal | new (pixel)   | adapt        | new (render)  |
| Ship layers (5 x 10)  | new           | new          | new           |
| Enemies (4 shapes)    | new           | adapt        | new           |
| Bosses (5)            | new           | adapt        | new           |
| Projectiles (3)       | new           | adapt        | new           |
| Collectables (17 + 6) | new           | adapt, new 6 | new           |
| Achievement badges    | keep          | adapt        | new           |
| HUD icons (16)        | adapt (pixel) | keep         | adapt         |
| Branding              | keep          | keep         | keep          |
| Background            | new           | new          | new           |
| Shots, beams, effects | code          | code         | code + frames |
| Exhaust, shield, aura | code (pixel)  | code         | code + frames |
| UI font               | keep          | new          | new           |
| Dialogs and HUD skin  | CSS theme     | CSS theme    | CSS theme     |
| Sound effects (25)    | adapt or keep | keep         | new or keep   |
| Music                 | code          | code         | code          |

Rules that hold in every style:

- Enemy colour families (teal, silver, blue, pink) and the colour
  rules in `data/enemies.json` stay, because colour tells the player
  what an enemy is.
- Hitboxes come from data, never from art size.
- HUD text keeps 4.5:1 contrast and HUD graphics 3:1, and reduced
  motion and the 3 flashes per second limit apply.
- Ship parts in one style share one scale, one camera angle and one
  mount table (Stage 7).
