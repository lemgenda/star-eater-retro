<!-- markdownlint-disable MD013 MD060 -->

# Asset Generation Briefs

This document records only art that is still appropriate under the
owner-approved style contracts. Do not commission or generate a raster
asset where the contract requires SVG/CSS or code.

## Rules

- Use original art only; never copy a reference game's artwork.
- Record creator, source and licence evidence for every supplied or
  generated asset before production clearance.
- Keep hitboxes in `data/`; never infer gameplay collision from image size.
- Use greyscale only when the runtime intentionally tints an asset.
  Do not assume every Futuristic WebP image is greyscale or tintable.

## Modern 2D

The earlier M-1 to M-5 raster-image briefs are superseded by the
owner-approved Modern contract. Modern game objects and ship components
must use Iconify SVG or pure CSS; no additional raster images are allowed.
Effects are CSS/code-generated. The HUD is HTML/CSS with sharp Iconify
icons and solid colours, without gradients.

The 32 existing Modern WebP files are legacy raster assets still loaded
by the generic registry. They are recorded as requiring adaptation in
the manifest; replace their runtime use with Iconify SVG/CSS and remove
them from the active Modern registry. Do not generate replacement PNG,
WebP or JPEG files.

## Futuristic 3D

The current nested collection contains 108 files (65.76 MiB) under
`assets/images/styles/futuristic/`. It includes backgrounds, HUD/radar,
supporting extras, player sheets, enemies, bosses, projectiles and effects.
The six player top-down sheets (five player designs plus seasonal Santa)
are loaded by production and sandbox from the canonical shared directory.
Each sheet uses ten visual tiers and six rows: hull, shield, engine,
projectile weapon, beam weapon and ion core.

The other 102 files comprise 101 entries pending runtime mapping and one
exact duplicate. Their presence does not prove production integration.
The previous 49-file pack's 1.5 MiB budget is exceeded; owner approval of
a new budget or measured compression plan is required before any asset
is removed or downsampled. All 108 files still need source/licence review.

| Brief | Current state | Remaining action |
| --- | --- | --- |
| F-1 player hull/design | Six top-down WebP sheets are loaded by both runtimes | Visual review of each design, orientation and fallback |
| F-2 modular ship layers | Six rows × ten tiers are mapped through shared appearance config | Verify mounts, progression ranks and animation in browser |
| F-3 enemies and bosses | Nested WebP art is present but not mapped by the generic registry | Trace each enemy/boss asset to a specialized runtime consumer |
| F-4 explosions | Six explosion WebP files are present; frame counts/timing are not verified | Verify frame count, timing, reduced-motion behavior and production mapping |
| F-5 skill/attack effects | Shield, beam, projectile and boss/enemy effect files are present | Map each major effect; keep small transient effects CSS/code where approved |
| F-6 backgrounds | Seventeen background assets are present | Verify tile dimensions, parallax/repeat rules and runtime loading |

After runtime mapping, review the actual browser output before requesting
additional art. Do not create duplicates or assume the previous 1.5 MiB
budget is still applicable.
