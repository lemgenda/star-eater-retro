<!-- markdownlint-disable MD013 -->

# Asset Licensing

Evidence review as of 2026-12-22, reconciled to `docs/assets/asset-manifest.json`
generated 2026-12-22. Where authorship, source or licence could not be
established from repository evidence, the asset remains flagged for owner review.

## Summary

| Group                   | Manifest entries | Licence / status            | Evidence / attribution            |
| ----------------------- | ---------------- | --------------------------- | --------------------------------- |
| Font Awesome Free 7.1.0 | 44               | CC BY 4.0                   | Legal pages, file headers         |
| Drawn in this repo      | 116              | Project-owned               | Repository source and generation |
| Press Start 2P          | 4                | OFL 1.1                     | Legal pages, licence file         |
| Exo 2                   | 5                | OFL 1.1                     | Legal pages, licence file         |
| Recorded sounds         | 75               | Not recorded; needs review  | 25 recordings x 3 formats         |
| Achievement badge icons | 32               | CC BY 3.0 (source confirmed) | Game-icons.net; per-icon authors to record |
| Futuristic assets       | 192              | Not recorded; needs review  | Mixed additions; see below        |
| Modern assets           | 101              | Not recorded; needs review  | Dec 22 additions; see below       |

The current manifest contains **514 entries**. Exactly **368 entries** have
`license: null` and `replacementStatus: "needs-licence"`: 75 audio files,
192 Futuristic assets and 101 Modern assets. The 32 achievement badge icons
are sourced from the Game-icons.net Space collection as confirmed by the
project owner; Game-icons.net states that icons are CC BY 3.0 (with some
individual CC0 exceptions) and requires author attribution. The manifest
must be updated to record this source and licence after the 32 individual
icon files are mapped to their Game-icons.net names and authors. The audio files
represent 25 recordings in three formats each. The 293 style-image entries
(192 Futuristic and 101 Modern) are separate assets, not 293 proven third-party
works; their original authorship, source and licence evidence are not recorded
in the manifest. This status means evidence is missing, not that infringement
has been established. Resolve each asset group using owner-supplied evidence
or replace assets whose rights cannot be established.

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
  into those generated style sets. The 99 newly added nested Futuristic
  images are a separate set with unverified original source and licence.

These assets carry no third-party notice and were added in this
repository's history. Ownership follows the project. The manifest's
116 project-owned files are the authoritative count across all asset
formats and style variants.

## Nested Futuristic Images: Needs the Owner

The 192 manifest entries under `assets/images/styles/futuristic/` include
ship sheets, ship and boss/enemy VFX, backgrounds, HUD and other prepared art.
Their recorded Git history establishes when files entered the repository,
not who created them, their original source, or what licence applies. The
manifest records paths and byte sizes; visual/runtime review and rights
verification are separate checks. All 192 remain `license: null` and
`replacementStatus: "needs-licence"` until evidence is provided. Duplicate
entries remain flagged separately pending owner confirmation.

Owner action: identify the original creator/source and applicable licence,
confirm permission for modification and redistribution, and provide any
required attribution. Do not treat the repository commit as proof of
project ownership or clearance.

## Modern Style Assets: Needs the Owner

The current manifest contains 101 entries under `assets/images/styles/modern/`
with no recorded licence. This includes the December 22 background tile,
parallax and galaxy-object artwork as well as other Modern style assets. The
recent addition or reconciliation of these files establishes repository
presence and commit history only; it does not establish the creator, original
source, permission to modify, or permission to redistribute. All 101 remain
flagged until the owner supplies source and rights evidence or they are
replaced with project-owned artwork. Record any required attribution in the
legal pages and in the manifest.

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
