# Style Asset Matrix

What each presentation style can take from today's assets and what it
must get new (owner decision D-01: Retro is the default, and today's
art is the base of Modern). Until a style has its own file for an
asset, it falls back to today's file (Stage 2), so every style is
always complete.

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
