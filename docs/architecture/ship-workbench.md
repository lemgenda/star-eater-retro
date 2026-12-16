# Ship Workbench Configuration

The standalone editor at `sandbox/starship-sandbox.html` is the authoring
workbench for ship behavior and presentation. Runtime code must consume
exported, versioned configuration rather than reimplementing editor values.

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

## Ship appearance and design integration

The sandbox already has authoring controls for Retro, Modern and
Futuristic looks, hull/decal colours, Futuristic chassis presets, sprite
sheet mapping, orientation, shield placement and scale. The game already
has separate rendering systems for visual styles, Futuristic sheet
loading, layer composition and mount positions.

The next integration stage should make these design values data-driven
through a versioned appearance configuration consumed by both hosts:

1. Visual-style defaults and per-style presentation parameters.
2. Futuristic design IDs and the top/left/right sheet assignments.
3. Hull/decal defaults and shield presentation settings.
4. Per-style mount geometry and layer offsets.
5. Validation that referenced sheet assets exist and have the expected
   10-column by 6-row layout.

Profile-owned colours and design choices must continue to override
workbench defaults where the account system grants those choices.
Game progression must continue to control which modules and variations
are unlocked; the sandbox should configure their design and placement,
not bypass progression.
