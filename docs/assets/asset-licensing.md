<!-- markdownlint-disable MD013 -->

# Asset Licensing

Licence and provenance status reconciled to the 2026-12-20 manifest.
Where the repository history does not establish a source or licence, the
entry is explicitly left unrecorded rather than inferred from appearance.

## Summary

| Group | Files | Licence / status |
| --- | ---: | --- |
| Font Awesome Free 7.1.0 | 57 | CC BY 4.0 |
| Project-owned assets | 102 | Project-owned |
| Press Start 2P and Exo 2 | 9 | OFL 1.1 |
| Recorded sounds | 75 | Not recorded; needs owner review |
| Achievement badge icons | 32 | Not recorded; needs owner review |
| New Modern/Futuristic art | 171 | Not recorded; needs owner review |

The manifest contains 278 assets with no recorded licence. All are flagged
`needs-licence`. This is a clearance status, not a finding of infringement.
The owner must establish the source, licence and any attribution before
production approval.

## Font Awesome Free

- The original Font Awesome Free 7.1.0 files retain their header comments:
  "Font Awesome Free 7.1.0 by @fontawesome, License: fontawesome.com/license/free,
  Copyright 2025 Fonticons, Inc."
- Font Awesome Free is CC BY 4.0. Keep the header comment in any file derived
  from these icons and retain the credit on the legal pages.
- The Modern HUD copies sourced from the branding set inherit the source
  asset's licence and attribution status. The manifest records each copy
  separately because it is a separate file under the Modern style SSOT.

## Project-owned assets

The 102 project-owned files are identified individually in the manifest.
This includes the original generated sprite art and the project-authored CSS
outputs/SCSS sources in the Modern style folders. The new user-supplied
Modern/Futuristic image sets are not assumed to be project-owned merely
because they were pushed to this repository.

## Fonts

- Press Start 2P is by CodeMan38 under the SIL Open Font License 1.1.
  Its licence text is stored with the font and the legal pages credit it.
- Exo 2 is by Natanael Gama under the SIL Open Font License 1.1, sourced
  from `@fontsource/exo-2` 5.3.1. The latin and latin-ext WOFF2 subsets
  and licence text are stored in the repository.

Any new font must be self-hosted, licensed for web embedding and
redistribution, and cover latin-ext (Croatian diacritics).

## Recorded sounds: owner action required

The 25 recordings were imported in v0.3.0 from the JavaScript version of
the game (`lemgenda/main`, `assets/sounds/`), byte-identical to the MP3
originals. The Opus and AAC files were transcoded from those. No author,
source or licence is recorded in either repository.

Confirm who made the recordings and under what licence, then add any
required credit to the legal pages. Until then all three formats for each
recording remain `needs-licence` in the manifest: 25 recordings x 3
formats = 75 files.

## Achievement badge icons: owner action required

The 32 SVG files under `assets/images/badge-icons/` are referenced
achievement badge icon artwork. Their original source and licence were not
established from the available repository files or history. They are
distinct from the project-drawn pixel achievement badges under
`assets/images/design/`.

Identify the original source and applicable licence, record the evidence and
required attribution, or replace them with newly drawn project-owned icons.
No assumption is made that these files are Font Awesome assets.

## New Modern and Futuristic art: owner action required

The new style asset folders contain 171 image files without recorded
provenance/licence:

- Futuristic: 135 files across backgrounds, collectables, HUD atlases,
  ship sprites and VFX.
- Modern: 25 collectable SVGs and 11 player/enemy SVGs.

The 16 Modern HUD icons are copies of the existing branding HUD icons; their
licence/attribution status is inherited from the source entries. The
manifest keeps the source and copied file records separate.

For the 171 new images, confirm whether they are original work, commissioned
work, or derived from third-party material. Record author/source, licence,
attribution and any modification terms. Do not treat file presence or
repository ownership as evidence of copyright ownership.

## Icon assessment

- Existing HUD icon meanings remain consistent across styles. Modern now has
  style-local SVG copies and style switching; Futuristic still needs its
  prepared HUD atlases sliced and integrated.
- The stats/profile dialog inserts 32 shared achievement badge SVGs from
  `assets/images/badge-icons/`. They are cross-style assets and should remain
  in the shared folder rather than being copied into Modern. Other modal
  controls are text-labelled; no additional modal icon set is missing.
- Game-object art is separate from UI iconography. Modern enemy/boss SVGs
  with CSS path geometry must be inserted inline; Futuristic prepared art
  still needs runtime mapping and visual verification.
