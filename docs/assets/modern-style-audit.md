# Modern and Futuristic Style Asset Audit

**Audit base:** `main` at
`851e1483a29b2b8f085f4aba6ca6518a88a953f6`.

**Update 2026-12-23 (v0.54.0):** the galaxy-object atlases are replaced by 18
single transparent WebP objects per style, and all three styles draw them
through `js/modules/ui/parallax.ts`. The Modern tree holds 125 files. The icon
stylesheets moved to `css/components/icons-modern.css`, which is plain CSS
without an SCSS source. The sections below describe the audit base, except
"Futuristic background composition", which is current. Two of their findings no
longer hold: `js/modules/ui/parallax.ts` loads the Modern tiles and space
objects, and the 2026-12-23 additions raised the action icons from 15 to 22,
and those of 2026-12-24 to 27. The
current state is in `asset-usage-map.md`.

## Modern asset structure

The Modern style tree currently contains 101 tracked files:

- `background/spawnable-objects`: two galaxy-object WebP atlases.
- `background/tiled`: 12 base extension tiles, four gas tiles, four
  galaxy-object tiles and four star tiles.
- `collectables`: 25 SVG icons plus SCSS and compiled CSS.
- `hud`: 16 HUD state SVGs, HUD SCSS/CSS and 15 modal/action SVG icons
  in `icon-buttons`.
- `ships`: 11 self-contained SVG ship/enemy/boss assets plus SCSS/CSS.

A byte-level SHA audit found no exact duplicate files inside the Modern
tree. Similar-looking or alternate state files must not be deleted based
on filename or visual assumptions.

## Corrections made in this reconciliation

- The global Modern stylesheet imported the obsolete
  `modern/player-enemies/` path. It now imports
  `modern/ships/player-enemies.css`.
- The tactical icon stylesheet referenced nonexistent sibling `icons/`
  and `buttons/` directories. Its SVG masks now resolve to the 15 SVG
  files in the same `icon-buttons/` directory.
- Removed the WebP tactical-button rules from the Modern stylesheet.
  Those images are not part of the Modern folder and the Modern contract
  is vector/CSS based.
- Added a canonical SCSS source for the Modern action-icon mask
  stylesheet and loaded the compiled CSS through `style-modern.css`.
- Corrected the Futuristic galaxy-object tile selection to use the four
  files that actually exist, including `...tile-04.webp`. The previous
  list requested a nonexistent `...tile-0.webp`.
- Added a Futuristic prepared-button stylesheet for all 15 normal/hover
  pairs, including Sandbox, with keyboard focus and disabled-state
  treatments.

## Modern HUD icon inventory

The live HUD icon states are pause, sound-on, sound-off, score, level,
life, shield, highscore, star, ammo, nose-beam, star-power, radar,
ion-pulse and endless-mode/star-blaster.

The separate action-icon set contains:

`ADMIN SETTINGS`, `CLOSE`, `FINISH GAME`, `GAME MANUAL`,
`GAME SETTINGS`, `GAME SPECS`, `GAME TIPS`, `HANGAR`, `LOG IN`,
`LOG OUT`, `PROFILE`, `REGISTER`, `REPLY`, `RESET`, and
`SANDBOX`.

All 15 have a matching SVG and mask rule. The icon stylesheet now
contains vector masks only. No extra icon is added without a
corresponding product control or semantic use.

## Modern background assets

The black-background parallax tile files and the two galaxy-object
atlases are present, but the current `Parallax` compositor imports only
the Futuristic background directory and is not style-aware. Therefore,
these Modern assets are inventoried but are not yet runtime-integrated.
Do not mark them active or claim Modern background parity until a
separate Modern compositor/style branch consumes these exact assets and
browser tests cover level transitions and responsive rendering.

The malformed Modern stars filename
`paralax-layer-stars-tile0+4.webp` was renamed to
`paralax-layer-stars-tile04.webp` without changing its blob content.

## CSS and SCSS source policy

Where SCSS and compiled CSS coexist, SCSS is the source of truth and
checked-in CSS must be generated from it. Keep filenames paired and test
the generated output for parity. The repository currently has no Sass
compiler dependency or build step, so this policy is not yet
mechanically enforced. Avoid keeping multiple competing stylesheets
for the same component.

## Remaining Modern implementation gaps

- Modern background tile and spawnable-object atlases are not consumed
  by a Modern-specific compositor.
- The full-player SVG does not replace separate ship-layer assets for
  engine glow, engine, beam weapon, projectile weapon, Ion Core, decal
  and shield.
- Confirm all 15 action icons against actual modal/control usage and
  keyboard focus states in the browser.
- Modern ship and effect rendering still requires the complete
  SVG/CSS-only world-renderer migration.
- Confirm source/provenance and licensing for newly added image assets
  in the asset manifest.

## Futuristic background composition

The Futuristic compositor uses six base cells. Every cell receives a
Stars texture. Gas and Galaxy Objects each independently appear on one
to six cells, with one of four authored variants. Galaxy-object cells
also receive one random transparent object from `spawnable-objects/`, at
half the tile height. Black tile backgrounds are keyed visually using
`mix-blend-mode: screen`.

## Validation boundary

Asset presence is not proof of runtime integration, visual correctness
or licensing. This audit records file structure and path consistency;
browser visual comparison and asset provenance remain separate
sign-off gates.
