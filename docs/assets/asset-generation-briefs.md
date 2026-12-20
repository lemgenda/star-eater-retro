<!-- markdownlint-disable MD013 MD060 -->

# Asset Generation Briefs

This document records only art that is still appropriate under the owner-approved style contracts. Do not commission or generate a raster asset where the contract requires canvas, SVG/CSS or code.

## Rules

- Use original art only; never copy a reference game's artwork.
- Record creator, source and licence evidence for every supplied or generated asset before production clearance.
- Keep hitboxes in `data/`; never infer gameplay collision from image size.
- Use greyscale only when the runtime intentionally tints an asset. Do not assume every Futuristic WebP image is greyscale or tintable.

## Modern 2D

Modern ship/game objects remain canvas-first; the generic sprite registry is deliberately `modern: {}` and does not load a prepared raster sprite pack. The dedicated Modern HUD icon loader uses 16 SVG icons, and the Santa SVG is referenced by production and sandbox.

The current Modern directory contains 74 files: 16 WebP background tiles, 52 SVG files, three CSS files and three SCSS files. Sixteen HUD SVGs are active, one Santa SVG is referenced, and the remaining 57 files are under review. This includes 25 collectable SVGs, 11 other enemy/player SVGs, 16 background WebP tiles and six CSS/SCSS files. The background tiles are not loaded by the current Futuristic-only parallax module. Do not treat unreferenced files as active, delete owner-supplied assets or commission new raster sprite art without an explicit contract change.

## Futuristic 3D

The current nested collection contains **161 files (32.63 MiB)** under `assets/images/styles/futuristic/`. It includes backgrounds, HUD/radar, supporting extras, player sheets, enemies, bosses, projectiles and effects. The six player top-down sheets (five player designs plus seasonal Santa) are loaded by production and sandbox from the canonical shared directory. Each sheet uses ten visual tiers and six rows: hull, shield, engine, projectile weapon, beam weapon and ion core.

The 77 verified runtime mappings are 21 enemy/boss hulls, 23 standard collectables, six player/Xmas chassis sheets, 25 tiled background layers and two spawnable-object atlases. The other 84 files remain under runtime review. All 161 files still need source/licence review. The historical 1.5 MiB budget is exceeded; owner approval of a new budget or a measured compression plan is required before any asset is removed or downsampled.

| Brief | Current state | Remaining action |
| --- | --- | --- |
| F-1 player hull/design | Six top-down WebP sheets are loaded by both runtimes | Visual review of each design, orientation and fallback |
| F-2 modular ship layers | Six rows x ten tiers are mapped through shared appearance config | Verify mounts, progression ranks and animation in browser |
| F-3 enemies and bosses | 16 enemy variants and five boss hulls mapped to nested logical IDs | Verify facing, scale and level progression in live gameplay |
| F-4 explosions | Explosion WebP files remain in the 84-file review set | Verify frame count, timing, reduced-motion behavior and production mapping |
| F-5 skill/attack effects | Shield, beam, projectile and boss/enemy effect files remain in review | Map each major effect; keep small transient effects CSS/code where approved |
| F-6 backgrounds | 25 tiled layers and two spawnable-object atlases are wired | Verify randomized level coverage and responsive rendering |

After runtime mapping, review the actual browser output before requesting additional art. Do not create duplicates or assume the previous 1.5 MiB budget is still applicable.
