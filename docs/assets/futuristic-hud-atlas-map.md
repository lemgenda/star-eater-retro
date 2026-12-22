# Futuristic HUD atlas map

This inventory maps Futuristic UI artwork to the semantic HUD and UI.
Labeled PNGs are reference sheets only; never render their labels.
Runtime artwork comes from the matching unlabeled sheets.

## In-game HUD

Production atlas: `hud-elements-game-empty.png` (1024 × 1024).
Labeled reference: `hud-elements-game-labeled.png`.

- **Radar toggle:** cyan active and dark inactive switch variants.
  Reflect the real radar unlock and state.
- **Shield toggle:** cyan active and dark inactive shield switch variants.
  Bind to the actual shield control state.
- **Sound toggle:** cyan active and red-muted switch variants.
  Reflect the game's mute state.
- **Pause / play:** separate square pause and play controls.
- **Shield pool:** shield-emblem horizontal frame; cyan fill lives in
  `hud-elements-game-fillings.png`.
- **Hull pool:** ship-emblem horizontal frame; green fill lives in the
  fillings atlas.
- **Ammunition / missile storage:** separate bullet and missile slot strips.
  Show only the inventory state that exists and is unlocked.
- **Laser energy:** magenta-emblem horizontal frame; magenta fill lives
  in the fillings atlas. Bind to energy / energyCapacity.
- **Cooldown dials:** red beam, violet pulse and cyan shield rings.
  Bind each only to its matching runtime cooldown / heat state.
- **Lives / gold stars:** cyan ship and amber star segmented strips.
  The artwork has nine cells; never imply more than the real count/goal.
- **Score / high score:** separate dark and gold score plaques.
  Render live numbers as semantic text, not baked into artwork.
- **Level / stage:** amber and cyan winged plaques. Render live values
  as semantic text.

The fillings atlas is `hud-elements-game-fillings.png` (1024 × 1024).
It contains three horizontal fill bars (cyan, green, magenta), three
segmented circular rings (red, violet, cyan), and two groups of three
vertical cells (cyan and amber). Do not use the glow halo as part of a
value mask; define the inner fill / segment mask separately.

## General UI

Production atlas: `hud-elements-game.png` (864 × 1152).
Labeled reference: `hud-elements-general-labeled.png`.

- Five rank plates and five standalone rank emblems, in ascending visual
  order from the simple chevron to the laurel badge.
- Text input, dropdown, slider, checked / unchecked round controls,
  checked / unchecked square controls.
- Standard, amber-important and red-critical button plates, each with a
  corresponding illuminated hover treatment.
- Tactical square controls in two rows: profile, hangar, login, logout,
  identity/profile details, game settings, admin settings, tips, manual,
  specs, reset, reply/back, close and finish-game flag.

`image_1eecbf96.png` is a separate 1024 × 1024 alternate general-UI
layout with comparable components, but it is not byte-identical to the
864 × 1152 production atlas. Keep it out of runtime references until its
provenance and intended role are established.

## Dialogs and panel frames

Production dialog atlas: `hud-dialogs.png` (1024 × 1024).
Labeled reference: `hud-dialogs-labeled.png`.

- Large modal frame with title rail and close control.
- Blue information / confirmation panel and red critical panel, each
  with two button plates.
- Cyan top-pointer tooltip, amber side-pointer callout, and compact
  amber horizontal notification / toast plate.

Panel frame strip: `hud-frames.png` (1024 × 250). It contains four
portrait-oriented panel frames arranged horizontally: neutral steel,
cyan-highlighted, amber and red-critical. The red variant has protruding
corner hardware; keep all four source rectangles independent.

## Provisional source rectangles

The renderer currently uses the following visually bounded source rectangles
from the 1024 × 1024 unlabeled gameplay atlas. These values are not yet
alpha-edge measured; verify against the source PNG before declaring the atlas
mapping final.

| Frame | Source rectangle (x, y, width, height) |
| --- | --- |
| Shield pool | 34, 266, 462, 76 |
| Hull pool | 528, 266, 462, 76 |
| Ammunition | 118, 370, 292, 78 |
| Missiles | 610, 370, 292, 78 |
| Energy pool | 34, 478, 462, 82 |
| Lives | 96, 700, 336, 76 |
| Stars | 592, 700, 336, 76 |
| Score | 144, 804, 240, 78 |
| Gold score | 636, 804, 244, 78 |
| Level | 108, 906, 312, 88 |
| Stage | 596, 906, 328, 88 |

The large dialog frame uses `x=48, y=38, width=928, height=442`, with
provisional nine-slice source insets of 112 px horizontally and 96 px
vertically.

## Current runtime integration

`js/modules/ui/futuristic-hud-atlas.ts` loads the unlabeled empty-game
atlas and keeps semantic DOM responsible for live values, accessible
names, keyboard operation and controls.

Currently drawn behind semantic HUD elements:

- Score, level, lives, stars, shield pool, hull pool, energy pool,
  ammunition, missiles and mini-boss/stage frames. Each frame is contained
  within its item bounds without distorting its source aspect ratio; the
  responsive HUD grid wraps telemetry into separate cells. Pool labels remain
  in the DOM for assistive technology while the atlas supplies the visual icon.
- Pause/play and sound controls in the topbar.
- The large modal frame from `hud-dialogs.png`.

The modal frame uses nine-slice drawing so its corners and title rail are
not stretched. The source rectangles and insets in the renderer are
provisional visual bounds; they have been exercised in browser captures,
but still need pixel-boundary verification against the source PNG.

## Not yet integrated

- Radar and shield toggles.
- Red beam, violet pulse and cyan shield cooldown rings.
- Ammo/missile cell fills and lives/star cell fills.
- Power-up buttons and their state-specific artwork.
- Rank plates, inputs, dropdowns, sliders, general button plates and
  tactical square controls from `hud-elements-game.png`.
- Blue/critical panels, tooltip/callout and toast plates from
  `hud-dialogs.png`; the compact panel strip from `hud-frames.png`.

## Integration constraints

1. Keep semantic DOM as the source of live values, accessible names,
   keyboard operation and controls. Artwork is decorative.
2. Keep the existing state model authoritative: campaign lives/stars;
   Endless shield/hull/quota; ammo and energy only when unlocked; boss
   and power status only when present.
3. Use unlabeled artwork in production. Labeled sheets are references.
4. Use nine-slice rendering for scalable buttons and dialog frames.
   Do not stretch corner hardware.
5. Clip horizontal fills and circular rings independently using live
   values. Do not animate an entire atlas as one sprite.
6. Measure source rectangles and alpha bounds before finalizing atlas
   crops. Keep the current provisional crop values explicitly marked
   until pixel-boundary verification is complete.
7. Keep the alternate general-UI image out of runtime references until
   its provenance and intended role are established.

## Validation status

Primary HUD frames, topbar controls, the large dialog frame and live
horizontal shield/hull/energy fill masks are integrated. Aspect-safe frame
scaling and responsive telemetry wrapping are implemented. Exact-head CI run
[#50877335147](https://github.com/lemgenda/star-eater-retro/actions/runs/50877335147)
passed on `7104a2fb94d6bec40c07906b4859cee7d531656a` and uploaded 130
browser screenshots. The capture set includes production HUD/dialog states
in English and Croatian and production gameplay across all three styles at
desktop/mobile. Initial visual review confirms the mini-boss HUD item has
its own non-overlapping row. The 1024px atlas source rectangles and dialog
nine-slice insets are still provisional and have not been alpha-edge measured;
cooldown rings, power-button/toggle artwork and general UI controls remain open.
All three runtime-loaded PNGs (`hud-elements-game-empty.png`,
`hud-elements-game-fillings.png` and `hud-dialogs.png`) list
`js/modules/ui/futuristic-hud-atlas.ts` and its unit test as usage references
in the asset manifest. Creator/licence
clearance remains open. Production/sandbox parity for ship assets is tracked
separately from these gameplay HUD atlases.
