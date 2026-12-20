# Modern and Futuristic Style Asset Audit

**Audit base:** main image update `143505a`, reconciled on
`feat/shared-style-assets`.

## Modern asset structure

- `modern/collectables`
  - 25 SVG icons.
  - `collectables.scss` and compiled `collectables-icons.css`.
  - Covers the 23 current collectable kinds plus
    `nick_changer_token` and `present`.
  - CSS masks reference sibling SVG files instead of embedding duplicate
    data URIs.

- `modern/player-enemies`
  - 11 SVGs: five bosses, four enemy archetypes, player ship and Santa.
  - `player-enemies.scss` and compiled `player-enemies.css`.
  - The nine SVGs that previously depended on sibling CSS path declarations
    are now self-contained.

- `modern/hud`
  - 16 SVG icons.
  - `hud.scss` and compiled `hud-icons.css`.
  - The StylePresenter switches HUD image URLs to this folder in Modern mode.

## HUD and modal icon inventory

The live HUD uses 16 icon states: pause, sound-on, sound-off, score, level,
life, shield, highscore, star, ammo, nose-beam, star-power, radar, ion-pulse,
endless-mode and star-blaster.

The Modern HUD copies retain the existing Font Awesome Free 7.1.0 artwork.
They have not been converted to Iconify. The original branding copies remain
the fallback for Retro and Futuristic until their separate HUD renderers are
completed.

No modal currently references an image or SVG icon. Modal controls are
text/button controls, so there is no existing modal icon asset to migrate.
If icons are later added to modal controls, add them to the relevant style
folder and register them through the same style-aware icon path.

## Remaining Modern sprite gaps

The Modern sprite registry resolves the current boss, enemy and collectable
sprites plus the player avatar. Four base logical sprites still have no
Modern-specific art:

- `player-decal`
- `projectile-big-meteor`
- `projectile-burst`
- `projectile-meteor`

The two extra collectable icons `nick_changer_token.svg` and `present.svg`
are present but are not part of the 23-kind collectable registry.

The full-player SVG does not replace separate Modern ship-layer assets for
engine glow, engine, beam weapon, projectile weapon, Ion Core, decal and
shield. Those rendering paths still need the Modern SVG/CSS-only
implementation.

## Futuristic background composition

The six `background-layer-extension-tile-01.jpg` through `-06.jpg` images
are the six base cells. Every cell receives one of four Stars textures.
Gasses and Galaxy Objects each independently appear on a random one-to-six
cells per level, selecting among their four supplied textures.

The black backgrounds of those parallax textures are keyed visually using
CSS `mix-blend-mode: screen`. Each cell selected for Galaxy Objects also
receives one random transparent object from the two 3×3 atlases:

- `spawnable-objects/galaxy-objects1.png`
- `spawnable-objects/galaxy-objects2.png`

The two files `image_68282227.jpg` and `image_8706802b.jpg` are present in
the tiled folder but are not part of the named 6+4+4 layer sets. They remain
inventoried pending owner classification.

## Shared sandbox/game assets

Production Futuristic ship-sheet loading, the sandbox and the browser
validator now resolve player/Xmas sheets from
`assets/images/styles/futuristic/ships`.

The sandbox-local `sandbox/assets` tree was removed after 12 unique
ion-burst/projectile VFX sheets were migrated into the shared Futuristic
tree. Older or unreferenced sandbox sprite and VFX copies were not retained
as a second source of truth. The Modern Santa SVG was renamed from
`santa..svg` to `santa.svg`.

## Build note

The repository has no Sass compiler dependency or SCSS build step. Each
Modern folder therefore contains its SCSS source plus the corresponding
checked-in CSS output. Those files must be kept in sync until a Sass
pipeline is introduced.

## Validation notes

- The asset manifest is reconciled to tracked files under `assets/`.
- Provenance and technical metadata remain marked for review where they have
  not been independently verified.
- Futuristic SpriteCache preserves authored image colours instead of applying
  the generic gameplay tint.
- Full Futuristic VFX integration, the Retro canvas-first HUD, the Modern
  SVG/CSS-only world renderer and the Futuristic prepared-image HUD remain
  separate A1 runtime work. This asset reorganization does not claim that
  those broader style contracts are complete.
