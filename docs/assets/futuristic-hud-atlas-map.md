# Futuristic HUD atlas map

This inventory maps the supplied Futuristic UI artwork to the existing semantic HUD and UI. The labeled PNGs are reference sheets only: **never render their labels as part of the game UI**. Runtime artwork comes from the matching unlabeled sheets.

## In-game HUD

| Runtime element | Base artwork | State/fill artwork | Behavioural mapping |
|---|---|---|---|
| Radar toggle | `hud-elements-game.png`, radar ON/OFF pair | Static ON/OFF variants | Reflect radar unlock/state; keep keyboard and accessible control semantics. |
| Sound toggle | `hud-elements-game.png`, sound ON/OFF pair | Static ON/OFF variants | Reflect mute state. |
| Pause / play | `hud-elements-game.png`, pause and play tiles | Static | Existing pause/resume action. |
| Shield pool | `hud-elements-game.png`, shield bar frame | `hud-elements-game-fillings.png`, cyan horizontal fill | Bind fill to shield / shieldMax. |
| Hull pool | `hud-elements-game.png`, hull bar frame | `hud-elements-game-fillings.png`, green horizontal fill | Bind fill to hull / hullMax. |
| Ammunition | `hud-elements-game.png`, ammo slot strip | Segmented cells from fillings atlas only if a per-round cell display is desired | Existing bullets / capacity value; do not imply capacity beyond actual state. |
| Missile storage | `hud-elements-game.png`, missile slot strip | Segmented cells if a missile inventory is exposed | Do not show while missile inventory is not part of current HUD state. |
| Laser energy | `hud-elements-game.png`, laser bar frame | `hud-elements-game-fillings.png`, magenta horizontal fill | Bind to energy / energyCapacity. |
| Laser cooldown | `hud-elements-game.png`, circular laser dial | `hud-elements-game-fillings.png`, magenta ring | Bind to beam cooldown/heat state only when the semantics match. |
| Ion Pulse cooldown | `hud-elements-game.png`, circular pulse dial | `hud-elements-game-fillings.png`, violet ring | Bind to Ion Pulse cooldown state. |
| Shield cooldown | `hud-elements-game.png`, circular shield dial | `hud-elements-game-fillings.png`, cyan ring | Bind to shield cooldown state. |
| Lives | `hud-elements-game.png`, lives strip | Cyan segmented cells | Bind to current lives; atlas label says max 9, so do not exceed nine cells. |
| Gold stars | `hud-elements-game.png`, gold-star strip | Amber segmented cells | Bind to earned stars / configured maximum. |
| Current score / high score | `hud-elements-game.png`, separate score frames | Static frames | Render live numbers as semantic text, never bake text into the image. |
| Level / stage | `hud-elements-game.png`, level and stage plaques | Static frames | Render live numbers as semantic text. |

## General UI

Source reference: `hud-elements-general-labeled.png`; unlabeled production atlas: `hud-elements-game.png`. `image_1eecbf96.png` is an additional visually matching unlabeled copy and is not the primary runtime source.

- Player tags: Rookie, Pilot, Ace, Elite and Veteran.
- Standalone rank icons: the same five rank tiers.
- Form controls: text input, dropdown, slider, checkbox on/off and selectbox on/off.
- 9-slice button backgrounds: standard, important and critical, each with normal and hover artwork.
- Tactical square buttons: Profile, Hangar, Login, Logout, Register, Game Settings, Admin Settings, Game Tips, Game Manual, Game Specs, Reset, Reply, Close and Finish Game; each has a hover state.

## Dialogs and panel frames

Source reference: `hud-dialogs-labeled.png`; unlabeled production counterpart: `hud-dialogs.png`.

- Main modal window with title rail and close control.
- Info/confirmation popup.
- Critical alert popup.
- Top-pointer tooltip.
- Side-pointer callout.
- Toast notification banner.

The separate `hud-frames.png` atlas contains four transparent square panel frames: standard, cyan-highlighted, amber and red-critical.

## Integration constraints

1. Preserve the existing semantic DOM as the source of live values, accessible names, keyboard operation and controls. Artwork is decorative and must not replace text or controls.
2. Keep the existing HUD state model authoritative: campaign lives/stars; Endless shield/hull/quota; ammunition and energy only when unlocked; boss and power status only when present.
3. Use the unlabeled artwork in production. Labeled sheets are visual references, not runtime sprites.
4. Use 9-slice rendering for scalable buttons and dialog/popup frames; do not stretch corner hardware.
5. Horizontal fills and circular rings need independent clipping/masking driven by live values. Do not animate the complete atlas as a single sprite.
6. Exact source rectangles, nine-slice insets and fill masks must be recorded in a machine-readable atlas map before wiring the runtime. They are intentionally not guessed from the labeled previews.
7. The unnamed `image_1eecbf96.png` visually duplicates the general-HUD sheet; keep it out of runtime references until byte/pixel identity and provenance are checked.

## Validation status

This is a visual/semantic inventory, not a claim that the sprites are integrated. Crop coordinates, runtime component bindings, responsive layouts and production/sandbox screenshot parity remain outstanding A1 work.
