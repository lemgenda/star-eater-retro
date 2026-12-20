# Modern and Futuristic style asset audit

**Audit base:** `main` image update `143505a`, reconciled on branch `feat/shared-style-assets`.

## Modern asset structure

| Folder | Current contents | Runtime role |
|---|---:|---|
| `modern/collectables` | 25 SVG icons, `collectables.scss`, compiled `collectables-icons.css` | 23 current collectable kinds plus `nick_changer_token` and `present`; CSS masks reference the SVG files instead of embedding duplicate data URIs. |
| `modern/player-enemies` | 11 SVGs, `player-enemies.scss`, compiled `player-enemies.css` | Five bosses, four enemy archetypes, player ship and Santa. The nine SVGs that previously depended on sibling CSS path declarations are now self-contained. |
| `modern/hud` | 16 SVG icons, `hud.scss`, compiled `hud-icons.css` | Style-owned HUD icons; StylePresenter switches HUD image URLs to this folder in Modern mode. |
 
### HUD and modal icon inventory

The live HUD references these 16 icon files: pause, sound-on, sound-off, score, level, life, shield, highscore, star, ammo, nose-beam, star-power, radar, ion-pulse, endless-mode and star-blaster. The Modern HUD copies are in `modern/hud` and currently retain the existing Font Awesome Free 7.1.0 artwork; they have not been converted to Iconify. The original branding copies remain the fallback for Retro and Futuristic until their separate HUD renderers are completed.

No modal currently references an image or SVG icon. Modal controls are text/button controls, so there is no existing modal icon asset to migrate. If icons are later added to modal controls, they should be added to the relevant style folder and registered through the same style-aware icon path.

### Remaining Modern sprite gaps

The Modern sprite registry now resolves all current boss, enemy and collectable sprites plus the player avatar. Four base logical sprites still have no Modern-specific art:

- `player-decal`
- `projectile-big-meteor`
- `projectile-burst`
- `projectile-meteor`

The two extra collectable icons `nick_changer_token.svg` and `present.svg` are present but are not currently represented by the 23-kind collectable registry. The full-player SVG does not replace the separate Modern ship-layer assets required for engine glow, engine, beam weapon, projectile weapon, Ion Core, decal and shield; those rendering paths still need the Modern SVG/CSS-only implementation.

## Futuristic background composition

The six `background-layer-extension-tile-01.jpg` through `-06.jpg` images are the six base cells. Each cell always receives one of four Stars textures. Gasses and Galaxy Objects each independently appear on a random one-to-six cells per level, selecting among their four supplied textures. Their black backgrounds are keyed visually using CSS `mix-blend-mode: screen`. Every cell selected for Galaxy Objects also receives one random transparent object from the two 3×3 `spawnable-objects/galaxy-objects1.png` and `galaxy-objects2.png` atlases.

The two files named `image_68282227.jpg` and `image_8706802b.jpg` are present in the tiled folder but are not part of the named 6+4+4 layer sets; keep them inventoried pending owner classification.

## Shared sandbox/game assets

Production Futuristic ship-sheet loading, the sandbox and the browser validator now resolve player/Xmas sheets from `assets/images/styles/futuristic/ships`. The sandbox-local `sandbox/assets` tree was removed after the 12 unique ion-burst/projectile VFX sheets were migrated into the shared Futuristic tree; older/unreferenced sandbox sprite and VFX copies were not retained as a second source of truth. The Modern Santa SVG was renamed from `santa..svg` to `santa.svg`.

## Build note

The repository has no Sass compiler dependency or SCSS build step. Each Modern folder therefore contains its SCSS source plus the corresponding checked-in CSS output; those files must be kept in sync until a Sass pipeline is introduced.

## Validation notes

- Asset manifest reconciled to tracked files under `assets/`; provenance and technical metadata remain explicitly marked for review where not independently verified.
- Futuristic SpriteCache preserves authored image colours rather than applying the generic gameplay tint.
- The full Futuristic VFX integration, Retro canvas-first HUD, Modern SVG/CSS-only world renderer and Futuristic prepared-image HUD integration remain separate A1 runtime work; this asset reorganization does not claim those broader style contracts are complete.
