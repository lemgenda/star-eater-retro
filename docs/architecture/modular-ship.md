# Modular Ship Layer Sheet

Status: placeholder mounts, built in v0.46.0 (Stage 7), for the owner to
approve. Rules: `docs/game-design-spec.md`, Section 20.6, and proposals P-16
and P-17.

## 1. Layer Model

`shipLayers(world, look)` in `js/modules/render/ship-layers.ts` derives
the layers every frame from the world: component levels, mastery ranks
and unlocks. Nothing is stored, so the ship cannot drift from the
simulation, and a new run starts from the base layers by itself. The
campaign always shows the base layers (D-13).

Draw order, back to front (`#`), with the rank or level that sets each
layer's variation (damage ranks are the weapon's damage track):

| # | Layer              | Variation from       | Colour | Shown when        |
| - | ------------------ | -------------------- | ------ | ----------------- |
| 1 | `engineGlow`       | Rear Jets rank       | Hull   | thrusting         |
| 2 | `engine`           | Rear Jets rank       | Hull   | always            |
| 3 | `beamWeapon`       | beam damage          | Decal  | Alien Laser, cell |
| 4 | `hull`             | Structural Integrity | Hull   | always            |
| 5 | `projectileWeapon` | blaster damage       | Decal  | StarBlaster held  |
| 6 | `decal`            | none (1)             | Decal  | decal colour set  |
| 7 | `shield`           | Capacitor rank       | Hull   | shield raised     |

- **Variation (P-16):** `max(1, rank)`, so 1 to 10. Ranks 0 and 1 both
  show variation 1; rank 10 shows variation 10. Structural Integrity
  counts its level as the rank (10 levels).
- **Modules:** a weapon layer carries its mount modules (Section 2) and
  one module for each of its other tracks, named by stat and with its
  own variation: `fireInterval`, `range` and `bulletSpeed` on the
  projectile weapon; `width`, `range`, `reachSpeed`, `energyUse`,
  `cooldown`, `overheatChance` and `duration` on the beam weapon.
- **Animation state:** `idle`, `thrusting` (engine), `firing`,
  `cooling` and `locked` (beam), `firing` (projectile, while the gun
  reloads), `hit` (hull, while invulnerable) and `raised` (shield).
  Stage 12 animates them.

## 2. Mount Table

Ship space: units of the ship's size, `x` toward the nose, `y` to
starboard, the origin at the centre of the 640 by 640 sprite. A pair
is mirrored across the axis (`y` and `-y`). `MOUNT_TABLES` in
`js/modules/render/ship-mounts.ts` holds one table per style. Since
v0.50.0 (Stage 11) all three use anchors on the project's hull design
(`player-avatar` in `tooling/sprite-art/designs.py`), which every style
draws; the first anchors were fitted to the generic icon it replaced.

| Mark | Module              | x     | y     | Added by           |
| ---- | ------------------- | ----- | ----- | ------------------ |
| A    | `noseBlasters`      | 0.22  | 0     | the StarBlaster    |
| B    | `innerWingBlasters` | -0.06 | ±0.22 | damage rank 3      |
| C    | `thirdNoseBlaster`  | 0.33  | 0     | damage rank 10     |
| D    | `noseEmitter`       | 0.4   | 0     | the Alien Laser    |
| E    | `wingTipLasers`     | -0.2  | ±0.36 | beam damage rank 8 |
| F    | `engine`            | -0.36 | 0     | always             |

Progression is replacement-based: mark A is the single centred starter
blaster; damage rank 3 removes A and uses the two mark B inner-wing blasters;
damage rank 10 retains B and adds mark C at the nose. For the beam, mark D is
the initial nose emitter; beam damage rank 8 replaces D with the two mark E
wing-tip emitters.

![Mount positions on the ship](modular-ship-mounts.svg)

`tests/unit/ship-layers.test.ts` checks this table against the code.

The mounts are where shots and beams really start, the same in every style. The
art of a Futuristic beam also has a round start behind its mount, which reaches
the nose of the drawn ship. In the sweep of rank 10 the beams turn on the wing
tips, which stay where they are.

The drawn parts can be moved and put in another order without moving a mount:
`shared/ship-part-layout.ts`, set in the sandbox (`ship-workbench.md`). No ship
has such a layout today.

## 3. Transform and Colour

- **One transform:** every layer is drawn after one translate to the
  ship's interpolated position and one rotate by its facing.
  `shipToArena` gives a mount's arena position by the same rule.
- **Hull colour:** engine glow, engine, hull and shield. A custom hull
  too dark for the arena keeps the v0.38.0 light outline.
- **Decal colour:** weapons, player shots, beams and the Ion Pulse
  ring's glow. Without a decal colour, weapons keep today's orange
  (StarBlaster) and magenta (Nose Beam), and the ring stays white.
- **D-15:** shots, beams and weapon parts keep their shape and a light
  core; only the glow takes the decal colour.
- **P-17:** the shield glows in the hull colour and always keeps a light
  rim, so a dark custom hull cannot hide it. Its ring thickens with the
  Capacitor's variation.

## 4. Style-Specific Ship Art

- **Retro:** the hull, decal, engine, weapons and shield layers share the
  one selected hull tint. The profile exposes only one colour control.
- **Modern:** the player chooses one of four ships in the hangar:
  Starfighter, Battle Star, Scout and Interceptor. Each body is an icon of
  Game-icons.net cut into panels (`shared/modern-ship-panels.ts`).
  `shared/modern-ship-parts.ts` builds one SVG picture of the body with its
  engine, weapons and ion core, in solid colours: the hull and decal colours
  for the panels, and for each weapon the colour of what it fires.
  `modern-ship-pictures.ts` keeps one picture for each state the run reaches;
  the sandbox and the hangar show the same markup. All ships share the mounts
  of Section 2 and the same upgrade parts (owner, 2026-12-24):

  | Part              | What changes with the ten steps                       |
  | ----------------- | ----------------------------------------------------- |
  | Hull              | Wings grow; plates and pods bolt on                   |
  | Engine            | Wider nozzles, longer flames; two more from 5         |
  | Projectile weapon | Longer; more rings; muzzle from 6                     |
  | Beam weapon       | Larger lens, longer claws                             |
  | Ion core          | One more lit segment each step                        |
  | Shield            | Thicker ring in the hull colour, with a light rim     |

  The beam emitters are drawn above the hull, because they sit on it; only the
  boom of the nose emitter lies in the beam layer.

  Shield ring, brake jets, exhaust sparks and Star Power are solid shapes in
  the page (`js/modules/render/modern-ship-effects.ts`), under or over the ship.
- **Futuristic:** the player ship is drawn from checked-in 10-column by
  6-row WebP sheets, one top-down sheet per design: Comet, Hunter, Shadow,
  Striker, Thunder and the seasonal Santa. The older ids `white`, `black`,
  `blue` and `cherry` map to four of them. The rows are hull, shield,
  engine, projectile weapon, beam weapon and ion core; columns 1 to 10 are
  the visual upgrade tiers. `futuristic-ship-sheets.ts` loads and keys the
  selected sheet; `ship-sheet-rows.ts` cuts its rows at the empty gaps
  between them, for the game and the sandbox. These fixed designs
  are not tinted by the account colour palette.

The Futuristic sheets live in
`assets/images/styles/futuristic/ships/{player,xmas}/` and are shared by the
standalone sandbox and the production renderer; the sandbox keeps no assets
of its own. It loads the checked-in sheets automatically; manual uploads can
still replace a sheet for experimentation.

## 5. For the Owner to Decide

1. **Marks A to F.** Approved by the owner on 2026-12-26. The diagram uses today's
   Modern sprite; the Retro and Futuristic sprites have other outlines
   and get their own tables with their art.
2. **Wing beam origin.** Resolved in PR #95: combat now takes the initial
   beam origin from mark D and the Dual Laser origins from mark E using the
   shared ship-space-to-arena transform. The two wing beams replace the nose
   beam at the rank-8 milestone.
3. **Extra blasters fire.** Built in PR #98: in Survival Mode every active mount
   fires one projectile, from mark B at the inner-wing milestone and also from
   mark C at the third-blaster milestone. A volley of one, two or three
   projectiles uses one unit of ammunition. The owner confirmed the balance on
   2026-12-26.
4. **Shield colour.** Resolved by P-17, approved on 2026-12-13: the shield takes
   the hull colour, so the default ship's shield is gold instead of green.

Stage 12 adds the animations, the rank 10 rear sweep and the Ion Pulse
effect variations.
