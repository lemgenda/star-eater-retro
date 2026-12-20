<!-- markdownlint-disable MD013 MD060 -->

# Style Asset Integration Audit

Audit baseline: `main` at `143505ac95e463d34bdad6d2da465c3310fc9c5e`.

## Modern asset ownership

`assets/images/styles/modern/` is the style-local source of truth for Modern art.

| Folder | Contents | Runtime status |
| --- | --- | --- |
| `collectables/` | 25 SVGs: 23 current `COLLECTABLE_KINDS` plus `present` and `nick_changer_token`; SCSS source and CSS mask output | Mask CSS now references the SVG files directly rather than embedding duplicate data URIs. The canvas collectable renderer still needs the separate Modern SVG/DOM rendering path. |
| `player-enemies/` | 11 SVGs: player ship, Santa, four enemy archetypes and five bosses; nine per-entity CSS fill files | `santa.svg` is used by the production player painter and sandbox preview. Enemy/boss SVGs now embed standard `d` path data; insert inline so sibling `currentColor` styling applies. |
| `hud/` | 16 SVGs mapped to 21 HUD image elements (15 static keys plus dynamic `sound-off`); SCSS source and CSS mask output | HUD image tags are marked with `data-style-icon`; Modern style selection switches them to these style-local files. |
| Modal icons | 32 shared achievement badge SVGs populate the stats/profile dialog; other controls are text-labelled | Shared badges are used across styles and remain in `assets/images/badge-icons/`; no missing modal icon set. |

The HUD set covers high score, pause, sound on/off, score, level, lives, shield, star count, ammo, nose beam, Star Power, radar, Ion Pulse, Endless, and StarBlaster. The topbar brand logo remains a branding asset, not a style icon.

The current CSS pipeline is CSS-only: `package.json` has no Sass compiler or SCSS build step. The SCSS files are authoring sources and matching CSS outputs are checked in; automated Sass compilation is still a build-system task.

## Futuristic background inventory and composition

The Futuristic background folder contains:

- Six base scene tiles: `background-layer-extension-tile-01.jpg` through `-06.jpg`.
- Four Stars layer variants.
- Four Gasses layer variants.
- Four Galaxy objects layer variants.
- Two older unclassified tiled images: `image_68282227.jpg` and `image_8706802b.jpg`.
- Two separate spawnable-object atlases under `background/spawnable-objects/`.

The base tiles are black-backed scene plates with space objects. The parallax plates also use black backgrounds, so the renderer composites them with `mix-blend-mode: screen` rather than allowing an opaque black rectangle to cover the layers below.

Per level, the composition contract is:

1. Shuffle and use all six base tiles once in a 3x2 grid.
2. Assign one randomly selected Stars plate to every base tile.
3. Independently select 1–6 of the six tiles for Gasses, choosing a random Gasses plate for each selected tile.
4. Independently select 1–6 tiles for Galaxy objects, choosing a random Galaxy objects plate for each selected tile.
5. Keep layer depth and parallax speed ordered Stars (deepest/slowest), Gasses (middle), Galaxy objects (top/fastest).

The composition is generated from a separate seeded RNG derived from the run RNG state and level number. It does not advance or otherwise perturb the simulation RNG. The same level/seed pair produces the same composition; a level transition or new run generates a new composition. `js/main.ts` updates the `Parallax` scene from the live world each render frame.

The 23 gameplay Futuristic collectables are mapped to their prepared WebP sprites. The 21 boss/enemy sprites are mapped to gameplay logical IDs, and the six player/Santa chassis sheets load from the same shared asset folder in production and sandbox. The two extra collectable files (`present` and `nick_changer_token`) are not current gameplay kinds.

The 18 background tile/layer images are active; the two `image_*.jpg` files are not included in the six-tile rotation until their intended role is confirmed. The Galaxy spawnable-object atlases remain separate from the parallax Galaxy layer.

The Futuristic folder contains 135 images. There are 68 active assets totalling 12.62 MiB (27 ship/boss/enemy sprites, 23 collectables and 18 background images). The existing 1.5 MiB cap applies to the 27 ship/boss/enemy sprites, which total 1.61 MiB and exceed it by 0.11 MiB. The collectables add 1.17 MiB and the background variants add 9.83 MiB; measure those as separate runtime payloads and set a per-scene background transfer budget. Nine prepared HUD atlases and 52 VFX sheets remain unintegrated.

## Shared sandbox/game assets

The sandbox previously carried 112 files under `sandbox/assets/`. The current sandbox only loaded the configured player chassis sheets and a Santa preview SVG; the other copies were not referenced by its runtime code.

The sandbox now loads player sheets from `../assets/images/styles/futuristic/ships/` and Santa's vector preview from `../assets/images/styles/modern/player-enemies/santa.svg`. The duplicate `sandbox/assets/` tree has been removed. The production and sandbox tools therefore consume the same repository asset sources.

## Remaining integration work

- Futuristic prepared HUD atlases still need slice metadata and DOM/CSS integration for every HUD element and control.
- Futuristic collectables and 21 boss/enemy sprites are mapped to runtime logical IDs; 52 VFX sheets and nine HUD atlases still need slice metadata, integration and visual review.
- Modern collectables and player/enemy art still need the approved SVG/CSS rendering path; the current production renderer remains Canvas2D.
- Modern has no style-local projectile SVGs or player-decal art. Those elements must be CSS/inline SVG rather than new raster images.
- The Modern player/enemy SVGs must be injected inline for sibling CSS fill styling to apply.
- The SCSS authoring sources need a Sass compiler/build step if the project is to generate the checked-in CSS automatically.
- The background scene needs browser visual verification at desktop and mobile viewports, especially the 3x2 crop and layer brightness.
