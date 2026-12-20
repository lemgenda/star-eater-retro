<!-- markdownlint-disable MD013 -->

# Asset Licensing

Sources and licences of every asset, taken from the files and git history
available on 2026-12-20, with counts
reconciled to the 2026-12-20 manifest. Where a fact could not be
established, it says so.

## Summary

<!-- markdownlint-disable MD013 MD060 -->
| Group                    | Files | Licence / status             | Credited where             |
| ------------------------ | ----- | ---------------------------- | -------------------------- |
| Font Awesome Free 7.1.0  | 44    | CC BY 4.0                    | Legal pages, file headers  |
| Drawn in this repo       | 116   | Project-owned                | Not needed                 |
| Press Start 2P           | 4     | OFL 1.1                      | Legal pages, licence file  |
| Exo 2                    | 5     | OFL 1.1                      | Legal pages, licence file  |
| Recorded sounds          | 75    | Not recorded; needs review   | Nowhere                    |
| Achievement badge icons  | 32    | Not recorded; needs review   | Nowhere                    |
| Futuristic nested images | 161    | Not recorded; needs review   | Nowhere                    |
<!-- markdownlint-enable MD013 MD060 -->

The 268 files marked `needs-licence` in the manifest are 75 sound files,
32 badge icons and 161 nested Futuristic images. The original source and
licence evidence for the 161 images is not recorded; their addition to the
repository does not establish authorship or licence. This status means
evidence is missing; it is not a conclusion that the files infringe
third-party rights. The owner must resolve the groups separately.

## Font Awesome Free

- Each of the 44 files keeps its header comment: "Font Awesome Free
  7.1.0 by @fontawesome, License: fontawesome.com/license/free,
  Copyright 2025 Fonticons, Inc."
- Icons in Font Awesome Free are CC BY 4.0. Attribution is met by the
  file comments and the credit on the legal pages ("Icons: Font Awesome
  Free (CC BY 4.0)").
- Keep the header comment in any file derived from these icons.

## Drawn in This Repository

- The 10 achievement badges: 16 x 16 pixel art (`crispEdges`).
- 17 collectables: Alien Laser, Ammo Storage, Armour Plate, Battery
  Bank and Pack, Bullet and Bullet Pack, Engine Parts, Hull Plate, Save
  and Load Tokens, Shield Generator, Shield Upgrade, Star Energy,
  Structural Element, StarBlaster, Welding Set.
- 3 HUD icons: ammo, Nose Beam, StarBlaster.
- The player decal and the logo, plus the favicon, touch icon and app
  icon made from the logo.
- The Retro and Modern sprite sets, drawn by `tooling/sprite-art/` from
  shapes written for this project. No third-party art or image model went
  into those generated style sets. The 161 nested Futuristic
  images are a separate set with unverified original source and licence.

These assets carry no third-party notice and were added in this
repository's history. Ownership follows the project. The manifest's
116 project-owned files are the authoritative count across all asset
formats and style variants.

## Nested Futuristic Images: Needs the Owner

The 161 images under `assets/images/styles/futuristic/` were added in
repository commit `60775342ba3e12f34d6666b23191f76fa9374cfa`. The commit
establishes when the files entered this repository, not who created them,
where they originated, or what licence applies. The manifest records all 161
paths, but four Futuristic ion-burst WebP
byte sizes remain stale against the Git tree pending PR #174. Dimensions,
transparency, animation metadata and runtime use remain under review. All 161
have
`license: null` and `replacementStatus: "needs-licence"` until evidence is
provided. Two byte-identical copies are separately flagged as duplicates;
they are retained pending owner confirmation.

Owner action: identify the original creator/source and applicable licence,
confirm permission for modification and redistribution, and provide any
required attribution. Do not treat the repository commit as proof of
project ownership or clearance.

## Press Start 2P

The font is by CodeMan38, under the SIL Open Font License 1.1. The
licence text travels with the font in `assets/fonts/`, and the legal
pages credit it. Any new font must also be self-hosted, licensed for
web embedding and redistribution, and must cover latin-ext (Croatian
diacritics).

## Exo 2

The UI font of the Modern style (since v0.49.0) and the Futuristic
style (since v0.50.0) is by Natanael Gama, under
the SIL Open Font License 1.1, taken from `@fontsource/exo-2` 5.3.1
(Google Fonts files): the latin and latin-ext WOFF2 subsets in weights
400 and 700. The licence text travels with it in
`assets/fonts/exo-2-ofl.txt`, and the legal pages credit it.

## Recorded Sounds: Needs the Owner

The 25 recordings were imported in v0.3.0 from the JavaScript version
of the game (`lemgenda/main`, `assets/sounds/`), byte-identical to the
MP3 originals. The Opus and AAC files were transcoded from those. No
author, source or licence is recorded in either repository.

Owner action: confirm who made them and under what licence, and add
the credit to the legal pages if one is required. Until then all three
formats for each recording remain marked
`replacementStatus: "needs-licence"` in the manifest. There are 75
files (25 recordings x 3 formats), not 25 independent recordings.

## Achievement Badge Icons: Needs the Owner

The 32 SVG files under `assets/images/badge-icons/` are referenced
achievement badge icon artwork. Their original source and licence
were not established from the available repository files or history.
They are distinct from the 10 project-drawn pixel achievement badges
under `assets/images/design/`.

Owner action: identify the original source and applicable licence for
these 32 icons and record the evidence and required attribution. If
that cannot be established, replace them with newly drawn project-owned
icons before treating the set as cleared. Until then they remain
`replacementStatus: "needs-licence"` in the manifest. No assumption is
made here that they are Font Awesome assets.

## Icon Assessment

The `web-frontend` skill names Iconify as the icon catalogue; Font
Awesome Free is one of its sets, so the HUD icons already follow it. No
icon is replaced in this stage.

<!-- markdownlint-disable MD013 MD060 -->
| Icon group                  | Files | Kind         | Advice                |
| --------------------------- | ----- | ------------ | --------------------- |
| HUD player icons (FA)       | 8     | UI icon      | Keep, theme per style |
| HUD controls (pause, sound) | 3     | UI icon      | Keep                  |
| HUD top (score, star)       | 2     | UI icon      | Keep; dedupe the star |
| HUD ammo, beam, blaster     | 3     | UI icon      | Keep                  |
| Player hull (FA)            | 1     | Stand-in art | Bespoke, per style    |
| Enemies (FA)                | 16    | Stand-in art | Bespoke, per style    |
| Bosses (FA)                 | 5     | Stand-in art | Bespoke, per style    |
| Projectiles (FA)            | 3     | Stand-in art | Bespoke, per style    |
| Stars, Rocket, Bomb (FA)    | 6     | Stand-in art | Bespoke, per style    |
<!-- markdownlint-enable MD013 MD060 -->

The 13 Font Awesome UI icons are the 8 player icons, the 3 controls
(pause, sound on, sound off) and the 2 top icons. The other 31 Font
Awesome files are stand-in game art.

- **UI icons** stay Iconify sets (Font Awesome Free today). A style may
  change their colour or frame through CSS, never their meaning or
  their text label.
- **Retro HUD icons** may be pixel redraws of the same symbols.
- **Game art** (ship, enemies, bosses, projectiles, pickups) needs
  bespoke art in each style. Generic icons do not give the silhouettes
  and detail the styles call for.
