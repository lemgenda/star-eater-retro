# Ship Workbench Configuration

The standalone editor at `sandbox/starship-sandbox.html` is the authoring
workbench for ship behavior and presentation. Runtime code must consume
exported, versioned configuration rather than reimplementing editor values.

Staff open it from Staff tools in the game. `vite.tools.config.ts` builds the
pages of `TOOL_PAGES` (`tooling/pages.ts`) into the site after the game, so the
files of the game stay the same with or without them.

## One design for four pages

Ship workbench, showroom ("Bosses and enemies"), Survival difficulty and sounds
share `sandbox/sandbox.css`, the class `SandboxPage` (`sandbox/sandbox-page.ts`)
and one round menu (`sandbox/menu/`), approved by the owner on 2026-12-29:

- A hub in the corner is all there is at first, and the arena has the whole
  screen. A press opens a ring with the four pages; a page opens a fan with its
  parts; a part opens its panel at the left, and the menu shrinks into the
  corner, 30 % transparent. A press there opens it again; Escape, the hub or a
  press beside it shrinks it.
- An icon makes room for its curved name under the pointer or with the keyboard.
  On a touch screen the first tap on a part names it, the second opens it.
- The menu wears the style on show: prepared plates in Futuristic, solid shapes
  in Modern, pixels in Retro. The pages without a style take the last one.
- `sandbox/menu/menu-pages.ts` lists the pages and their parts. A part has its
  address (`difficulty.html#simulate`), and the elements of the page name their
  part in `data-part`. The chart also stands beside the sliders of the
  difficulty page (`data-beside`), except on phones.

The parts of the ship page:

| Part     | What it holds                                                |
| -------- | ------------------------------------------------------------ |
| Ship     | Style, design, colours, weapon looks, ship picture, scene    |
| Upgrades | The fifteen upgrades, by part of the ship                    |
| Flight   | Speed, turning, weightlessness                               |
| Parts    | Where shots, beam and flames start; pictures of the parts    |
| Test     | Bots, your ship, obstacles, HUD of the game                  |
| Save     | For all players, this workbench as a file, project files     |

- A row whose setting does nothing now is not there (`data-when`,
  `sandbox/fitting-rows.ts`).
- On a phone the pages do not scroll. `sandbox/cards.ts` puts the rows on cards
  that fit the screen, turned by a wipe or the arrows under them; after the last
  card of a part comes the next part. The stylesheet decides when: a host with
  `overflow-y: hidden` turns cards, any other scrolls.
- Questions stand in a window of the page (`sandbox/questions.ts`).

## What the sandbox shares with the game

The sandbox draws with the modules of the game and keeps only its controls:

- `sandbox/game-arena.ts` puts the bots and obstacles into a game world and lets
  the game draw enemies, beams, hazards, explosions, exhaust and score popups.
- `sandbox/game-stage.html` shows the HUD or the background of the game in a
  frame over and under the canvas. The controls are in the parts Test and
  Ship; they are not part of an exported configuration.
- `sandbox/weapon-numbers.ts` reads the upgrade sliders from the mastery tracks
  in `data/arsenal.json`.
- `sandbox/bot-combat.ts` passes every hit of a bot to the damage rule of the
  game. Absorption, repair and armour belong to a Survival run and are left out.
- The ship has the size of `data/game.json` at every rank.

`sandbox/sheet-worker.ts` loads the ship pictures and clears their background in
a worker, so the page does not stand still for them. The buttons over the arena
(`sandbox/flight-keys.ts`) hold down the keys they name; on a phone they are the
way to fly. Upright, the arena is above the controls; on its side, beside them.

## Boss and enemy showroom

`sandbox/showroom.html`, the page "Bosses and enemies", shows one boss in
one phase or one kind of enemy. `sandbox/showroom-world.ts` runs the simulation
of the game and `sandbox/showroom.ts` draws it with the renderer of the game.

- One attack can be picked alone. A phase starts with the change to it, as in
  the game, and then holds; a boss cannot be beaten.
- The ship flies by itself or follows the pointer. It takes hits as in the game,
  with its lives filled up again. No stars and no bombs appear.
- The numbers shown are those of `data/bosses.json` and `data/enemies.json`. The
  page changes and saves nothing.

## Flight configuration

`data/ship-flight.json` is the applied flight-tuning source of truth.
It contains the zero-G model, drift retention, turn speed, rotational
inertia, acceleration, reverse-thruster ratio and speed limit.

- The sandbox imports this file for its initial values.
- The sandbox exposes those values as controls and persists the full
  workbench state locally.
- **Files for the project: Flight** downloads a replacement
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

**Save as a file** saves the complete editor session: visual style, design of
the drawn and of the Futuristic ship, hull, decal and weapon choices, flight
settings, the mount table of each style, the layout of the ship parts, the
upgrade sliders, and for each Futuristic design its mapper settings (with its
own shield source) and the name of its picture. The browser keeps the same data,
so a reload brings the session back. The controls of the tab Test and of the
scene are kept in the browser only, beside it (`sandbox/test-settings.ts`).

**Files for the project: Flight** saves only the versioned runtime flight
configuration. This separation prevents editor-only state (for example,
a local file assignment or crosshair) from being mistaken for a setting
the game can load.

**Save for the game** (v0.80.0) gives every player the ships, mount points, part
layouts and flight on show, without a new version of the game. The server
accepts it from admins with their second factor only and checks it against
`shared/game-setup.ts`: flight stays within the sliders, and only pictures the
game already has are allowed. The first style and colours of a new player are
not part of it. Every save is a version with its admin and time; an older one,
or the game's own files, can come back. The game asks for the setup when it
opens and keeps the last one for a start without a connection
(`js/modules/config/saved-setup.ts`). A saved setup stands over
`data/ship-appearance.json` and `data/ship-flight.json`: after changing those
files, save again or go back to the game's own files. **Reset to the game** in
the sandbox shows what players have now.

## Importing

**Open a file** takes all three files and pictures. One reader,
`sandbox/workbench-config.ts`, serves the import and the reload:

- The file is read completely before anything changes. A file with broken mount
  tables, a wrong version or unusable flight settings is refused, and the
  session stays as it was.
- What a file does not hold stays as it is. For a design the file does list, a
  missing or unusable mapper field takes the value of the game. Unknown fields
  are ignored.
- Files of any age work: those with one shield source for all designs (it goes
  to the design they show), with only the mount sliders, with old design ids
  such as `white`, and without names of pictures (the design keeps the game's
  picture).
- A value finer than the step of its slider is kept until the slider is moved.

A picture given through **Open a file** goes to the design on show in
Futuristic. Files and the browser keep only its name, so after an import or a
reload the sandbox names the missing pictures at the top of the sidebar.
**Choose pictures** gives them back, each to the design that waits for that
name; **Use the game's pictures** drops them.

## Ship parts

"Pictures of the parts" moves the engine, the beam weapon, the guns and the ion
core of the ship on show by up to 0.3 ship sizes and changes which part lies
over which. Each Futuristic ship has a layout of its own; the four ships of
Modern share one, and so do those of Retro (`shared/ship-part-layout.ts`).

- Only the pictures move. Shots, beams and the light of the exhaust keep their
  mounts, so a layout cannot change the balance.
- The flames go with the engine. The decal and the shield keep their places, and
  the lenses of the beams of Modern and Retro always lie on top.
- A ship that was not changed is not in the exported file.

## Applied appearance configuration

`data/ship-appearance.json` is the game-ready, versioned appearance
source of truth. The sandbox imports the same defaults and **Files for the
project: Ships and parts** downloads a replacement file. Replace the checked-in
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
   mirrored mount pairs. Each style has a table of its own, and the
   sliders move the one of the style on show (`sandbox/mount-editor.ts`); at
   present all three hold the same points.
5. Optional, `parts`: where the parts of a ship are drawn and in which order.

The game reads these settings in its style defaults, ship-look defaults,
Futuristic sheet loader, shield renderer and mount table. The sandbox
exports every sheet assignment and refuses to export while any
required sheet is missing or still being restored. The JSON contains
paths, not image bytes: before applying the config, copy any new custom
sheet to the same path under `assets/images/styles/futuristic/ships/`, as a
WebP file whose name ends in `_topdown.webp`. The game and the sandbox
share that folder.

The old design ids `white`, `black`, `blue` and `cherry` have no controls. The
export gives them the values of the design they stand for (Hunter, Shadow, Comet
and Striker).

Profile-owned hull/decal choices and Futuristic design choices continue
to take precedence over defaults. Account tier checks still decide which
visual styles are available. Survival mastery and milestone state still
decide which modules and visual upgrade tiers are unlocked; the sandbox
changes their design and placement, not progression.
