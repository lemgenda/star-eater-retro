# Futuristic HUD atlas map

This inventory maps Futuristic UI artwork to the semantic HUD and UI.
Labeled PNGs are reference sheets only; never render their labels.
Runtime artwork comes from the matching unlabeled sheets.

## In-game HUD

- **Radar toggle:** radar ON/OFF variants in
  `hud-elements-game-empty.png`. Reflect the real unlock and state.
- **Sound toggle:** sound ON/OFF variants in the same atlas. Reflect mute.
- **Pause / play:** pause and play tiles in the same atlas.
- **Shield pool:** shield frame in the empty atlas; cyan horizontal fill
  in `hud-elements-game-fillings.png`. Bind to shield / shieldMax.
- **Hull pool:** hull frame in the empty atlas; green horizontal fill
  in the fillings atlas. Bind to hull / hullMax.
- **Ammunition:** ammo slot strip in the empty atlas. Keep the existing
  bullets / capacity value authoritative.
- **Missile storage:** missile slot strip. Do not show unless the game
  exposes a corresponding inventory state.
- **Laser energy:** laser frame in the empty atlas; magenta fill in the
  fillings atlas. Bind to energy / energyCapacity.
- **Laser cooldown:** circular laser dial and magenta ring. Bind only to
  the matching beam cooldown/heat state.
- **Ion Pulse cooldown:** pulse dial and violet ring. Bind to the actual
  Ion Pulse cooldown state.
- **Shield cooldown:** shield dial and cyan ring. Bind to the actual
  shield cooldown state.
- **Lives:** lives strip and cyan segmented cells. The atlas shows nine
  cells; do not imply more than the real lives count.
- **Gold stars:** gold-star strip and amber segmented cells. Bind to the
  configured star goal.
- **Current score / high score:** separate score frames. Render live
  numbers as semantic text, not baked into artwork.
- **Level / stage:** level and stage plaques. Render live numbers as text.

The labeled reference is `hud-elements-game-labeled.png`.
The unlabeled production atlas is `hud-elements-game-empty.png`.
The separate `hud-elements-game-fillings.png` contains three horizontal
fills (cyan, green, magenta), three circular rings (red, violet, cyan),
and cyan/amber segmented indicator cells.

## General UI

The reference sheet is `hud-elements-general-labeled.png`.
The unlabeled production atlas is `hud-elements-game.png`.
It contains:

- Player rank tags and badges: Rookie, Pilot, Ace, Elite and Veteran.
- Text input, dropdown, slider, checkbox and selectbox states.
- Standard, important and critical button backgrounds, each with hover.
- Tactical square buttons for Profile, Hangar, Login, Logout, Register,
  Game Settings, Admin Settings, Game Tips, Game Manual, Game Specs,
  Reset, Reply, Close and Finish Game, with hover states.

`image_1eecbf96.png` is an additional unlabeled copy with a matching
general-UI layout. It is not the primary runtime source.

## Dialogs and panel frames

The reference sheet is `hud-dialogs-labeled.png`; the production sheet
is `hud-dialogs.png`. The atlas contains:

- Main modal window with title rail and close control.
- Info/confirmation popup and critical alert popup.
- Top-pointer tooltip and side-pointer callout.
- Toast notification banner.

`hud-frames.png` contains four transparent square panel frames:
standard, cyan-highlighted, amber and red-critical.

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
6. Record exact source rectangles, nine-slice insets and fill masks in
   a machine-readable map before runtime wiring. Do not guess bounds.
7. Keep the extra general-UI copy out of runtime references until
   byte/pixel identity and provenance are checked.

## Validation status

This is a visual and semantic inventory, not runtime integration.
Crop coordinates, component bindings, responsive layouts and
production/sandbox screenshot parity remain outstanding A1 work.
