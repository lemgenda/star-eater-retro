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
6. Exact source rectangles, nine-slice insets and fill masks are not yet
   recorded. Do not guess bounds or wire atlas crops into runtime until
   those measurements are verified against the source PNG pixels.
7. Keep the alternate general-UI image out of runtime references until
   its provenance and intended role are established.

## Validation status

This is a visual and semantic inventory, not runtime integration.
Crop coordinates, component bindings, responsive layouts and
production/sandbox screenshot parity remain outstanding A1 work.
