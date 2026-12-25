# Ship Workbench Configuration

The standalone editor at `sandbox/starship-sandbox.html` is the authoring
workbench for ship behavior and presentation. Runtime code must consume
exported, versioned configuration rather than reimplementing editor values.

## What the sandbox shares with the game

The sandbox draws with the modules of the game and keeps only its controls:

- `sandbox/game-arena.ts` puts the bots and obstacles into a game world and lets
  the game draw enemies, beams, hazards, explosions, exhaust and score popups.
- `sandbox/game-stage.html` shows the HUD or the background of the game in a
  frame over and under the canvas. The controls are in "HUD & Background of the
  Game"; they are not part of an exported configuration.
- `sandbox/weapon-numbers.ts` reads the upgrade sliders from the mastery tracks
  in `data/arsenal.json`.
- The ship has the size of `data/game.json` at every rank.

## Flight configuration

`data/ship-flight.json` is the applied flight-tuning source of truth.
It contains the zero-G model, drift retention, turn speed, rotational
inertia, acceleration, reverse-thruster ratio and speed limit.

- The sandbox imports this file for its initial values.
- The sandbox exposes those values as controls and persists the full
  workbench state locally.
- **Export Game Flight Settings** downloads a replacement
  `ship-flight.json`. Replace `data/ship-flight.json` with that file,
  then rebuild and test the game.
- The game reads the same file through
  `shared/ship-flight-settings.ts`, which validates its version and
  numeric ranges with Zod.
- Both hosts call `shared/ship-flight-physics.js` for the deterministic
  flight step. Rendering, input devices, collisions and game progression
  remain host-specific.

The initial values preserve the game's existing keyboard-flight tuning
where possible. Sandbox tuning can intentionally change those values;
apply such changes only after checking gameplay balance and fairness
tests.

## Workbench session versus applied game configuration

**Export Workbench Config** saves the complete editor session: selected
visual style, chassis preset, hull/decal controls, shield source, asset
mapper settings, sheet assignments and flight settings. It is intended
for restoring a sandbox session.

**Export Game Flight Settings** saves only the versioned runtime flight
configuration. This separation prevents editor-only state (for example,
a local file assignment or crosshair) from being mistaken for a setting
the game can load.

## Applied appearance configuration

`data/ship-appearance.json` is the game-ready, versioned appearance
source of truth. The sandbox imports the same defaults and **Export Game
Appearance Settings** downloads a replacement file. Replace the checked-in
file with that export, then rebuild and validate the game.

The shared `shared/ship-appearance.ts` schema validates:

1. The default visual style, Futuristic design, hull colour and decal
   colour.
2. The top-down sheet path for each Futuristic design id, such as
   `player/comet_topdown.webp`. The runtime resolves each path against the
   bundled files in `assets/images/styles/futuristic/ships/{player,xmas}/`
   and reports a missing asset.
3. Futuristic sheet orientation and black-key threshold per design, plus
   shield source, scale and vertical offset.
4. Mount coordinates for nose blasters, inner-wing blasters, the third
   nose blaster, beam emitter, wing-tip lasers and engine, per style.
   The sandbox exposes normalized coordinate controls and preserves
   mirrored mount pairs; the current anchor set is shared across styles.

The game reads these settings in its style defaults, ship-look defaults,
Futuristic sheet loader, shield renderer and mount table. The sandbox
exports every sheet assignment and refuses to export while any
required sheet is missing or still being restored. The JSON contains
paths, not image bytes: before applying the config, copy any new custom
sheet to the same path under `assets/images/styles/futuristic/ships/`, as a
WebP file whose name ends in `_topdown.webp`. The game and the sandbox
share that folder.

Profile-owned hull/decal choices and Futuristic design choices continue
to take precedence over defaults. Account tier checks still decide which
visual styles are available. Survival mastery and milestone state still
decide which modules and visual upgrade tiers are unlocked; the sandbox
changes their design and placement, not progression.
