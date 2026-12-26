# Asset Provenance and Licensing Reconciliation

Audit date: 2026-12-22, updated 2026-12-25. Baseline:
`b92c8076ecf26c24ce4b8b7baa4bbdabc866822c`.
The file-level register at `docs/assets/asset-provenance.json` contains exactly
593 records. It records SHA-256 of raw file bytes, source claims, evidence,
verification status, and per-file uncertainty. The asset manifest remains the
inventory authority; its source/licence fields are aligned with the register.
The 2026-12-23 update replaced the galaxy-object atlases with single space
objects, renamed 49 files without changing their bytes and added 162 images.

## Result

- Group: Audio design
  - Files: 75
  - File types: 25 MP3, 25 M4A, 25 Opus
  - Status and finding: Owner-confirmed ChatGPT generation (explicit
    confirmation, 2026-12-22); no generation records, and rights remain
    unresolved.
- Group: Badge icons
  - Files: 32
  - File types: 32 SVG
  - Status and finding: Owner-confirmed Game-icons Space source group; no
    individual geometry match is verified.
- Group: Futuristic
  - Files: 337
  - File types: 337 WebP
  - Status and finding: 184 owner-confirmed Gemini generation based on Iconify;
    source icon/set/licence and transformation remain unresolved. 112 added on
    2026-12-23 without an origin statement: unverified. 11 made in this project
    on 2026-12-24 from owner-supplied art: ten button images and a dialog frame.
    Five mission icons of the same day are rendered from Game Icons (CC BY 3.0).
    25 hangar images made on 2026-12-25 from files the owner supplied: six are
    stills of the films below, owner-confirmed; 19 have no origin statement and
    are unverified.
- Group: Hangar films
  - Files: 6
  - File types: 6 MP4
  - Status and finding: Converted on 2026-12-25 from films the owner supplied.
    Owner-confirmed on 2026-12-26: made in Canva from the prompts of the owner and
    images generated with Gemini (Nano Banana 3). No licence is recorded.
- Group: Modern
  - Files: 166
  - File types: 122 SVG, 42 WebP, 1 CSS, 1 SCSS
  - Status and finding: 78 images owner-confirmed as an Iconify source group,
    except Santa (Gemini); 13 HUD SVGs partially verified through embedded Font
    Awesome Free notices; 32 images added on 2026-12-23 and 2 stylesheets
    unverified; 5 button icons from Material Design Icons and the
    gift of the Santa ship from Ant Design Icons partially verified. 30 icons of
    projectiles and collectables from Phosphor, Material Design Icons, Font
    Awesome 6, Fluent UI, Game Icons and Emoji One, partially verified. Five
    mission icons from Game Icons (CC BY 3.0), partially verified. The Retro
    bitmaps in `js/modules/render/retro-collectables.ts` and
    `retro-projectiles.ts` show the same subjects and share their open questions.
- Group: Retro space objects
  - Files: 18
  - File types: 18 WebP
  - Status and finding: Added on 2026-12-23 without an origin statement:
    unverified.
- Group: **Total**
  - Files: **634**

Register statuses: **365 owner-confirmed** (75 audio, 32 badges, 174 Futuristic,
78 Modern, 6 films), **69 partially-verified** (13 Modern HUD SVGs with an embedded
Font Awesome Free 7.1.0 notice, including the pause icon, 15 button images
with Material Design Icons, one Ant Design icon, 30 projectile and
collectable icons and ten mission icon files), **200 unverified**
(198 images added on 2026-12-23 to 25, and two Modern stylesheets) and
**0 verified**. The owner statements of 2026-12-22 predate the added images, so
the register does not apply them. In the asset manifest, 611 of these files
keep `license: null` and `needs-licence`; the 13 Font Awesome files
record `CC-BY-4.0`. No Iconify set or individual Game-icons icon is marked
verified because source-asset comparison was unavailable. No file is treated as
licensed without a recorded licence, and none is recorded as legally cleared.
`requires-replacement` is not assigned: provenance uncertainty alone
is not a decision to replace an asset.

## Status definitions

Four questions are separate, and an answer to one does not answer another:

1. **Origin (provenance):** where the file came from and how it was made. The
   register's `verificationStatus` covers only this question.
2. **Copyright ownership:** who, if anyone, holds copyright in the file. Neither
   the register nor the manifest determines it.
3. **Licence identification:** which licence is recorded. This is the `license`
   field; `null` means that none is recorded.
4. **Licence compliance and legal clearance:** whether the project meets the
   terms and may distribute the file. No status records or implies this.

- Status: `verified`
  - Where: Register
  - Meaning: The origin of this exact file was checked against independent
    source evidence
  - Does not mean: Legally cleared
- Status: `owner-confirmed`
  - Where: Register
  - Meaning: The project owner stated the origin of the file or its group; not
    independently checked
  - Does not mean: Owned by the project, licensed or cleared
- Status: `partially-verified`
  - Where: Register
  - Meaning: Evidence such as an embedded notice supports part of the record; a
    material point is still unchecked
  - Does not mean: Exact upstream match, or cleared
- Status: `unverified`
  - Where: Register
  - Meaning: No owner statement about the file and no other evidence establishes
    its origin or author
  - Does not mean: Infringing
- Status: `needs-licence`
  - Where: Manifest `replacementStatus`
  - Meaning: No licence is recorded, so `license` is `null`
  - Does not mean: A provenance status, or a finding of infringement

The register also allows `requires-replacement`, for an asset the owner has
decided to replace. The same definitions are stored in the register under
`statusDefinitions` and `conceptDefinitions`.

## Method and evidence limits

The local audit calculated SHA-256 for every record, checked every referenced
path, measured file sizes, parsed the 81 Modern SVGs of that date as XML,
extracted their viewBox, dimensions, element counts, path data lengths,
fills/strokes, transforms, groups, clipping paths, comments, generator metadata,
and embedded notices. Pillow inspected format, dimensions, mode, and frame count
for the 42 Modern WebP files. The two Modern CSS/SCSS files were inspected for
embedded data, imports, external URLs, and local references.

The official Iconify `collections.md` and `collections.json` were consulted as
collection-level sources, but the official icon corpus was not locally
available and PowerShell DNS/network access to raw GitHub was unavailable.
Therefore no Modern or Futuristic icon identity, set licence, or source-geometry
match could be established. Similarity and owner statements do not prove an
individual match. Game-icons individual pages were located for some filename
candidates, but no original SVG comparison was possible; those candidates are
not verified matches. See each JSON record for exact status and missing proof.

## AI-generated content and rights

The owner confirms that the audio was generated by ChatGPT (see
[Audio group](#audio-group)), that Futuristic files were generated by a Gemini
agent based on free Iconify icons, and that the Modern Santa ship was generated
by Gemini from owner prompts. These are provenance statements, not generation
logs. Prompts, provider sessions, generation dates, source references, and a
human edit history were not supplied. A sample-level review of the audio has not
been completed.

OpenAI's Terms of Use effective 2026-01-01 apply to ChatGPT for individuals.
They say, subject to law and the terms, that the user owns Output as between
the user and OpenAI and OpenAI assigns rights it may have; they also place
responsibility for input/output rights on the user and acknowledge that
outputs may not be unique. The assets' generation dates, account type and
applicable historical terms version were not supplied. Google's current
general Terms of Service say Google does not claim ownership of content
generated by some services, and require respect for third-party rights; the
terms also defer to service-specific additional terms. The historical Gemini
product, account type, applicable version/date and service-specific terms for
these files cannot be established from the supplied records. Neither provider
statement is a copyrightability ruling or clearance of third-party material.
Provider non-ownership language does not prove exclusive copyright or resolve
rights in source references. Under EU copyright principles, a work must reflect
the author's own intellectual creation through free and creative choices; the
extent of human contribution to these unrecorded generations is unknown. These
are evidence limits, not legal advice or a definitive infringement finding.

## Individual Game-icons candidates

Owner identifies the set as coming from the Space tag. The official site says
icons are provided under CC BY 3.0 and requests original-author credit; the
individual pages below identify Delapouite under CC BY 3.0. These are filename
candidates only: local-to-source geometry has not been compared, so none is
attributed as a verified match. The other badge files have no individual
candidate page established in this audit. CC0 exceptions must be checked on the
actual source page before attribution or licensing is recorded.

- Local file: `assets/images/badge-icons/alien-bug.svg`
  - Candidate individual page: [Alien
    bug](https://game-icons.net/1x1/delapouite/alien-bug.html)
  - Page author/licence: Delapouite, CC BY 3.0
  - Match: Unverified; no geometry comparison
- Local file: `assets/images/badge-icons/apollo-capsule.svg`
  - Candidate individual page: [Apollo
    capsule](https://game-icons.net/1x1/delapouite/apollo-capsule.html)
  - Page author/licence: Delapouite, CC BY 3.0
  - Match: Unverified; no geometry comparison
- Local file: `assets/images/badge-icons/asteroid.svg`
  - Candidate individual page:
    [Asteroid](https://game-icons.net/1x1/delapouite/asteroid.html)
  - Page author/licence: Delapouite, CC BY 3.0
  - Match: Unverified; no geometry comparison
- Local file: `assets/images/badge-icons/astronaut-helmet.svg`
  - Candidate individual page: [Astronaut
    helmet](https://game-icons.net/1x1/delapouite/astronaut-helmet.html)
  - Page author/licence: Delapouite, CC BY 3.0
  - Match: Unverified; no geometry comparison
- Local file: `assets/images/badge-icons/beam-satellite.svg`
  - Candidate individual page: [Beam
    satellite](https://game-icons.net/1x1/delapouite/beam-satellite.html)
  - Page author/licence: Delapouite, CC BY 3.0
  - Match: Unverified; no geometry comparison
- Local file: `assets/images/badge-icons/defense-satellite.svg`
  - Candidate individual page: [Defense
    satellite](https://game-icons.net/1x1/delapouite/defense-satellite.html)
  - Page author/licence: Delapouite, CC BY 3.0
  - Match: Unverified; no geometry comparison
- Local file: `assets/images/badge-icons/distress-signal.svg`
  - Candidate individual page: [Distress
    signal](https://game-icons.net/1x1/delapouite/distress-signal.html)
  - Page author/licence: Delapouite, CC BY 3.0
  - Match: Unverified; no geometry comparison
- Local file: `assets/images/badge-icons/earth-africa-europe.svg`
  - Candidate individual page: [Earth Africa &
    Europe](https://game-icons.net/1x1/delapouite/earth-africa-europe.html)
  - Page author/licence: Delapouite, CC BY 3.0
  - Match: Unverified; no geometry comparison
- Local file: `assets/images/badge-icons/earth-america.svg`
  - Candidate individual page: [Earth
    America](https://game-icons.net/1x1/delapouite/earth-america.html)
  - Page author/licence: Delapouite, CC BY 3.0
  - Match: Unverified; no geometry comparison
- Local file: `assets/images/badge-icons/earth-asia-oceania.svg`
  - Candidate individual page: [Earth Asia &
    Oceania](https://game-icons.net/1x1/delapouite/earth-asia-oceania.html)
  - Page author/licence: Delapouite, CC BY 3.0
  - Match: Unverified; no geometry comparison
- Local file: `assets/images/badge-icons/exploding-planet.svg`
  - Candidate individual page: [Exploding
    planet](https://game-icons.net/1x1/delapouite/exploding-planet.html)
  - Page author/licence: Delapouite, CC BY 3.0
  - Match: Unverified; no geometry comparison
- Local file: `assets/images/badge-icons/galaxy.svg`
  - Candidate individual page:
    [Galaxy](https://game-icons.net/1x1/delapouite/galaxy.html)
  - Page author/licence: Delapouite, CC BY 3.0
  - Match: Unverified; no geometry comparison
- Local file: `assets/images/badge-icons/interceptor-ship.svg`
  - Candidate individual page: [Interceptor
    ship](https://game-icons.net/1x1/delapouite/interceptor-ship.html)
  - Page author/licence: Delapouite, CC BY 3.0
  - Match: Unverified; no geometry comparison
- Local file: `assets/images/badge-icons/jupiter.svg`
  - Candidate individual page:
    [Jupiter](https://game-icons.net/1x1/delapouite/jupiter.html)
  - Page author/licence: Delapouite, CC BY 3.0
  - Match: Unverified; no geometry comparison
- Local file: `assets/images/badge-icons/lunar-module.svg`
  - Candidate individual page: [Lunar
    module](https://game-icons.net/1x1/delapouite/lunar-module.html)
  - Page author/licence: Delapouite, CC BY 3.0
  - Match: Unverified; no geometry comparison
- Local file: `assets/images/badge-icons/moon-orbit.svg`
  - Candidate individual page: [Moon
    orbit](https://game-icons.net/1x1/delapouite/moon-orbit.html)
  - Page author/licence: Delapouite, CC BY 3.0
  - Match: Unverified; no geometry comparison

The following badge files did not have an individual page candidate
established in this audit. For each, the original icon name/page, author,
licence, local comparison, modification state and attribution remain
unresolved. Obtain the original SVGs or perform a reproducible source-to-local
comparison before adding author credits or a blanket licence.

- Local file: `assets/images/badge-icons/alien-egg.svg`
  - Page/creator/licence: No individual page identified
  - Match: Unverified
  - Notes: No match established
- Local file: `assets/images/badge-icons/death-star.svg`
  - Page/creator/licence: No individual page identified
  - Match: Unverified
  - Notes: No match established
- Local file: `assets/images/badge-icons/mars-curiosity.svg`
  - Page/creator/licence: No individual page identified
  - Match: Unverified
  - Notes: No match established
- Local file: `assets/images/badge-icons/mars-pathfinder.svg`
  - Page/creator/licence: No individual page identified
  - Match: Unverified
  - Notes: No match established
- Local file: `assets/images/badge-icons/observatory.svg`
  - Page/creator/licence: No individual page identified
  - Match: Unverified
  - Notes: No match established
- Local file: `assets/images/badge-icons/planet-conquest.svg`
  - Page/creator/licence: No individual page identified
  - Match: Unverified
  - Notes: No match established
- Local file: `assets/images/badge-icons/planet-core.svg`
  - Page/creator/licence: No individual page identified
  - Match: Unverified
  - Notes: No match established
- Local file: `assets/images/badge-icons/rocket-thruster.svg`
  - Page/creator/licence: No individual page identified
  - Match: Unverified
  - Notes: No match established
- Local file: `assets/images/badge-icons/satellite-communication.svg`
  - Page/creator/licence: No individual page identified
  - Match: Unverified
  - Notes: No match established
- Local file: `assets/images/badge-icons/scout-ship.svg`
  - Page/creator/licence: No individual page identified
  - Match: Unverified
  - Notes: No match established
- Local file: `assets/images/badge-icons/solar-system.svg`
  - Page/creator/licence: No individual page identified
  - Match: Unverified
  - Notes: No match established
- Local file: `assets/images/badge-icons/space-shuttle.svg`
  - Page/creator/licence: No individual page identified
  - Match: Unverified
  - Notes: No match established
- Local file: `assets/images/badge-icons/spaceship.svg`
  - Page/creator/licence: No individual page identified
  - Match: Unverified
  - Notes: No match established
- Local file: `assets/images/badge-icons/starfighter.svg`
  - Page/creator/licence: No individual page identified
  - Match: Unverified
  - Notes: No match established
- Local file: `assets/images/badge-icons/ufo.svg`
  - Page/creator/licence: No individual page identified
  - Match: Unverified
  - Notes: No match established
- Local file: `assets/images/badge-icons/ursa-major.svg`
  - Page/creator/licence: No individual page identified
  - Match: Unverified
  - Notes: No match established

## Font Awesome HUD icons

Thirteen Modern HUD SVGs contain an embedded notice naming Font Awesome Free
7.1.0, Fonticons, Inc., and the Free licence URL. They are in
`assets/images/styles/modern/hud/`:

- `hud-controls-pause.svg`
- `hud-controls-sound-on.svg`
- `hud-controls-sound-off.svg`
- `hud-player-endless-mode.svg`
- `hud-player-ion-pulse.svg`
- `hud-player-level.svg`
- `hud-player-life.svg`
- `hud-player-radar.svg`
- `hud-player-score.svg`
- `hud-player-shield.svg`
- `hud-player-star-power.svg`
- `hud-top-highscore.svg`
- `hud-top-star.svg`

The path data of each file is identical to a file under `assets/images/branding/`
or `assets/images/design/` that carries the same notice and is already recorded
as CC BY 4.0. This shows consistency inside the repository. The upstream Font
Awesome files were not compared, so all 13 are `partially-verified`. The local
paths are filled cyan or gold. The manifest records `CC-BY-4.0` and attribution;
keep the notices.

## Modern SVG individual audit

The list is the 81-file inventory of 2026-12-23. SHA-256 is over raw local
bytes. All files parsed as XML; no exact Iconify source match is asserted unless
the file's own attribution provides source evidence. `no-match` means no source
match was established in this audit, not proof that no source exists.

- Path: `assets/images/styles/modern/collectables/alien_laser.svg`
  - SHA-256: `9a62ad8ee9465883cb707506c4a53e9d9f9060b086770eabed0c6fe45126b1a5`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 5 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/ammo_storage.svg`
  - SHA-256: `a7d9b75fb3534febc45ed0a3d5cbd59ef43a353e85bc2ce65e1cef3ce989ab2c`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 4 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/armour_plate.svg`
  - SHA-256: `313412a47126871d9cc4422359057fff124f641f9e7f20c03cc7835597532a30`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 2 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/azure_bomb.svg`
  - SHA-256: `dc2cbd151002c52964e6ec047a270d6728c0176f9d0874449345ed6b3e3cb24d`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 2 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/battery_bank.svg`
  - SHA-256: `f508ca4d857e30f0d362a48ff9e05164e3a86c96b19dc969af4466b23a5ed546`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 0 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/battery_pack.svg`
  - SHA-256: `8b283adbe62b6721a736544555bc4e22d2e6a5ac2cbe5052a7bd079ff22e0a57`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 3 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/blue_star.svg`
  - SHA-256: `32c2e939fb5e2db97cf1043ddea053e21ffb1148135bca85ccfe0e89b62bd951`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/bullet.svg`
  - SHA-256: `9e44019907a6819463d98b7f1ac7b24a6822d631c98a84c63109e2109eb19116`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 0 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/bullet_pack.svg`
  - SHA-256: `328782d8c21818f63705d3de663fc687476baef7ceff7435c1b9955bca0f1d3b`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 4 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/engine_parts.svg`
  - SHA-256: `4a09b3bd4c2ae4abd8bcdb93be8fd1c3acc069ae138cc03e8130b97f77d6275e`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 14 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/gold_star.svg`
  - SHA-256: `7cc3c1d1b328bf30d739be8ad13c67a5791b4fdb7822d7027b0566ad3ee68590`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/green_star.svg`
  - SHA-256: `02b9e7391f61ac09f42f07c10bd3a5c073cd77cfc766a6ab8bad37f95df768b4`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 4 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/hull_plate.svg`
  - SHA-256: `c76908baaaba269e4d529b8585819a1412768e0a123533184865fe4c4c9c5896`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 3 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/load_token.svg`
  - SHA-256: `763a04a46fbd0f02212e985220ff806b1d557c95e109e90972d78d843f0674c0`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 3 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/nick_changer_token.svg`
  - SHA-256: `12448428070f5f8f6e55e0f3906f89d9e9f199cfea9089a9fc02cbf0ec2e967a`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 2 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/present.svg`
  - SHA-256: `357f3c32b11196fdbffb02349d21b447290b62cf4be84c63fa381dfb66453b03`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 3 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/purple_star.svg`
  - SHA-256: `0f4067e62771808875c3f2d3d24dfe13f0791d4c6791182393d4ea702df87933`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 3 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/red_rocket.svg`
  - SHA-256: `0c19978ce683703f26e6cdbe37e6105d2accccfd7829c81c79fe892c4b3947a2`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 4 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/save_token.svg`
  - SHA-256: `18e95aec0fe2e15693d92be492c8f5e71ad65389ebb0e44a10b2885033071555`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 3 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/shield_generator.svg`
  - SHA-256: `5dd94050ea62754be0d2d121dfda931b635e98167037412123e2681f6dab7498`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/shield_upgrade.svg`
  - SHA-256: `42274dfaebc4e38646d065155b928c6d2cae8d9541ff2031f0b5b733e5e1077a`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 3 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/star_blaster.svg`
  - SHA-256: `e22bf67668a4c2f4f08fafb8463c4bb6431930329f64515f90af43c74b4f7a10`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 0 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/star_energy.svg`
  - SHA-256: `60934d5602fb4b59da6a591e548c34eee57354c57d5fb80929c66108eac81b78`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/structural_element.svg`
  - SHA-256: `94bda30f4d33f3036e78ff49f7cddf66a5b47c12b4b3165bd23d6b5e622eddbd`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 7 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/collectables/welding_set.svg`
  - SHA-256: `a3921501d5e3199111cdb2df87eb23a657c3340d10b1201c75567e325a509050`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor, none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/hud-controls-pause.svg`
  - SHA-256: `97123caa2b9c5bf4e91f5b45b74e34872fee099ec8492a71b86aab980daf1432`
  - viewBox: 0 0 640 640
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: #00ffff
  - Match result: no-match
  - Licence: CC-BY-4.0
- Path: `assets/images/styles/modern/hud/hud-controls-sound-off.svg`
  - SHA-256: `36b102d206b93a7ca08f6336f138b5a078b995e25f38e71087753e6bb0cd5fe4`
  - viewBox: 0 0 640 640
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: #00ffff
  - Match result: no-match
  - Licence: CC-BY-4.0
- Path: `assets/images/styles/modern/hud/hud-controls-sound-on.svg`
  - SHA-256: `45eda793b8dab56c9a456bbb33b800d9ccf337565e73549963da58fc800d354b`
  - viewBox: 0 0 640 640
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: #00ffff
  - Match result: no-match
  - Licence: CC-BY-4.0
- Path: `assets/images/styles/modern/hud/hud-icons/campaign-hud.svg`
  - SHA-256: `596f0f298fb255d0a116661ca5331fd86594c24dca30c02b4c6dc2b547d4444f`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/hud-icons/hotseat-coop-hud.svg`
  - SHA-256: `652776ad6719427aea93013c9166e1eecca24fdab575d59c5da71fa1c9996f17`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/hud-icons/network-coop-hud.svg`
  - SHA-256: `0162bcc7730029b733702a116ff555c69edd4cca8782b9eaa6e3048403326c0f`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/hud-icons/skynet-home-team-hud.svg`
  - SHA-256: `023aa9a2f2fb1ca97d6399fd6d1380ee8fa09698bd4a227c1fecbf004c569719`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/hud-icons/skynet-hud.svg`
  - SHA-256: `fcef948f8f44f0af966cc0bf47a1ef4a5161f448ac27a1a6746c177ae312d9c3`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/hud-icons/skynet-team-hud.svg`
  - SHA-256: `650044571a958a4f4354b84f0870ecb5cab2875d1fabb451ce9152116c80046a`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/hud-icons/survival-hud.svg`
  - SHA-256: `d2c5ea56602b256f5af04ff82734b3fcf73786f437876425c9e7ea95402b9523`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/hud-player-ammo.svg`
  - SHA-256: `51f8ec9a6b84ad9a22547a0037e88d7eeb881b2408515d41a98cb1935079b031`
  - viewBox: 0 0 640 640
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: #00ffff
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/hud-player-endless-mode.svg`
  - SHA-256: `c4f56d627a6b60be18bcac07afb56d6d41e55387e16fcc35677c666b700f92ef`
  - viewBox: 0 0 640 640
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: #00ffff
  - Match result: no-match
  - Licence: CC-BY-4.0
- Path: `assets/images/styles/modern/hud/hud-player-ion-pulse.svg`
  - SHA-256: `a885f9d4d4dc0fc0639de0632a8de144a3e6c23699fb3678a96a09c343506aaf`
  - viewBox: 0 0 640 640
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: #00ffff
  - Match result: no-match
  - Licence: CC-BY-4.0
- Path: `assets/images/styles/modern/hud/hud-player-level.svg`
  - SHA-256: `b35264a32cdf7920f8b0ac89224b35f962d8c21420c85d5c8a96c69b9d933b69`
  - viewBox: 0 0 640 640
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: #00ffff
  - Match result: no-match
  - Licence: CC-BY-4.0
- Path: `assets/images/styles/modern/hud/hud-player-life.svg`
  - SHA-256: `9d45f222c5739940f14670436a5a13ca7f9fb5d70e1eeb2d69034d36d60a84ce`
  - viewBox: 0 0 640 640
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: #00ffff
  - Match result: no-match
  - Licence: CC-BY-4.0
- Path: `assets/images/styles/modern/hud/hud-player-nose-beam.svg`
  - SHA-256: `6c773a81ea702f864075644db610c078a7bb0792620b7bf45335c3a14f9ceb34`
  - viewBox: 0 0 640 640
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: #ff4fd8
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/hud-player-radar.svg`
  - SHA-256: `509c2b55f968ac3ead74c63fa39fed61fa97965bcc73a040bcf9c2946fb512a8`
  - viewBox: 0 0 640 640
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: #00ffff
  - Match result: no-match
  - Licence: CC-BY-4.0
- Path: `assets/images/styles/modern/hud/hud-player-score.svg`
  - SHA-256: `90136797717b5380ada8bea49144df689b3d08f08cb6780d707a25efe917c679`
  - viewBox: 0 0 640 640
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: #00ffff
  - Match result: no-match
  - Licence: CC-BY-4.0
- Path: `assets/images/styles/modern/hud/hud-player-shield.svg`
  - SHA-256: `0d5bdf4cba0aa18891fd2166f9b74f2761c9be92e222defb254fefbd555ad80d`
  - viewBox: 0 0 640 640
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: #00ffff
  - Match result: no-match
  - Licence: CC-BY-4.0
- Path: `assets/images/styles/modern/hud/hud-player-star-blaster.svg`
  - SHA-256: `63be41599adf7070a9abe384030ad941240c3ac636c4c05ccc3a73a4095ddf91`
  - viewBox: 0 0 640 640
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: #00ffff
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/hud-player-star-power.svg`
  - SHA-256: `38fdbf747fb1aea4f88793a61fefb305636d1f1d988d4874509a269ffc05783e`
  - viewBox: 0 0 640 640
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: #00ffff
  - Match result: no-match
  - Licence: CC-BY-4.0
- Path: `assets/images/styles/modern/hud/hud-top-highscore.svg`
  - SHA-256: `89e16415c109c8e94b1e59f7ab0b1e008c662f84b5deb7abe91039020f4e3a76`
  - viewBox: 0 0 640 640
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: #ffd700
  - Match result: no-match
  - Licence: CC-BY-4.0
- Path: `assets/images/styles/modern/hud/hud-top-star.svg`
  - SHA-256: `076773530d862d8ac0c00b006e32b9912e17557fc689238594616871fd5d54b3`
  - viewBox: 0 0 640 640
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: #ffd700
  - Match result: no-match
  - Licence: CC-BY-4.0
- Path: `assets/images/styles/modern/hud/icon-buttons/admin-settings.svg`
  - SHA-256: `aa50848af808bc6cb978b6e8b0d9dbd3b8f8c9d8faab09c41def2844ce924975`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/campaign.svg`
  - SHA-256: `596f0f298fb255d0a116661ca5331fd86594c24dca30c02b4c6dc2b547d4444f`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/close.svg`
  - SHA-256: `9c8677592fef9cbad0c022854dfe1808d01662dc10e5566553a8562b42254565`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/finish-game.svg`
  - SHA-256: `20d18733f62f1836aeaf4d6f7b62e1721964389a4d05805c3c1ececa11cef66a`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/game-manual.svg`
  - SHA-256: `7dc776b9d9127c13f8b06387bdf4d335804cdb079d4ac86003b10b06aee241b8`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/game-settings.svg`
  - SHA-256: `b3ee78ef7011f7159ebd3974cf3ec5c8ba3ae1c8aae98dabc1a969026309aba0`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/game-specs.svg`
  - SHA-256: `7d0b3e31f6c9e91ccdabd12e532c25e4f3b8a8e8ca8746e0d52a4cd4bcd446db`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/game-tips.svg`
  - SHA-256: `102b288db1db4601730b8cdfa4a4982393feea21c7f15587e9d1cc54fce8743f`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/hangar.svg`
  - SHA-256: `56ee2b0ef8c4fc207204b806e81cf7accb97a83d91eaa1d6a2ace7f9c7f21de4`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/hotseat-coop.svg`
  - SHA-256: `652776ad6719427aea93013c9166e1eecca24fdab575d59c5da71fa1c9996f17`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/log-in.svg`
  - SHA-256: `1855b94bbc880d68030d99854971ec7a5bae584f82709f0c9bb1bbfb19cbd98a`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/log-out.svg`
  - SHA-256: `736ec51e7e141b43bd75a6be75069bd2238f933a6618bc371a7af8d2a61b17f6`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/network-coop.svg`
  - SHA-256: `0162bcc7730029b733702a116ff555c69edd4cca8782b9eaa6e3048403326c0f`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/profile.svg`
  - SHA-256: `d81f6c61a4c3ca648aa17fad1f2d4b92cc9f4a746ddbd58d4bdd11d9d95d9bf4`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/register.svg`
  - SHA-256: `91f31d249ebaa779ba77ae7c7acac95829a76f8bc53ed46c22e2ce8c88660feb`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/replay.svg`
  - SHA-256: `534107be1f80ca29449ddfd5e82eb40510f546e18512cfeb970e0b9fa839cc36`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/reset.svg`
  - SHA-256: `1ac5eb3ee970a716da596fc4128ba39482431b306f6f687bbdf9162e87e00e75`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/sandbox.svg`
  - SHA-256: `012147f0e3b8e580a6e0148e0e346b58121db544f8e9a883f9d5a541a19c9fbc`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/skynet-home-team.svg`
  - SHA-256: `023aa9a2f2fb1ca97d6399fd6d1380ee8fa09698bd4a227c1fecbf004c569719`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/skynet-team.svg`
  - SHA-256: `650044571a958a4f4354b84f0870ecb5cab2875d1fabb451ce9152116c80046a`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/skynet.svg`
  - SHA-256: `fcef948f8f44f0af966cc0bf47a1ef4a5161f448ac27a1a6746c177ae312d9c3`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/icon-buttons/survival.svg`
  - SHA-256: `d2c5ea56602b256f5af04ff82734b3fcf73786f437876425c9e7ea95402b9523`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/ships/beam-shooter.svg`
  - SHA-256: `b7338f2e73aa6c494225bd4f09ec2cc6304545df986d819164f676a189f7c58b`
  - viewBox: 0 0 512 512
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/ships/biohazard-titan.svg`
  - SHA-256: `2ca3b0a58aa3c6d656aea1f0245c7d3256aeefbbf5befbb953e2b7bec4e43d34`
  - viewBox: 0 0 512 512
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/ships/cosmic-horror.svg`
  - SHA-256: `e404ad3f9ba62b75e1a4b1dd8ecf037a89da3c8a97140078682483bef72d256b`
  - viewBox: 0 0 512 512
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/ships/destroyer.svg`
  - SHA-256: `d36801a5fd4d02c0414d641b785771f04bd939b5484400aec8d8c4681e35c42b`
  - viewBox: 0 0 512 512
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/ships/meteor-commander.svg`
  - SHA-256: `0cf0fb28267a1209cc0e7e5a779eaf3ec45e2b60045e2dbbf8cd1c07a27f02e0`
  - viewBox: 0 0 512 512
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/ships/player-ship.svg`
  - SHA-256: `d3f98eac497dcd091313f7ad4f2977e8bb6c68a7db6f6765228971a186644b91`
  - viewBox: 279 -323.1 800 800
  - Extracted geometry and metadata: 10 path(s); 9 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: none
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/ships/rammer.svg`
  - SHA-256: `d0deea4ba973f9e1a11d75c4609122c49d7ce5f82e106a00bf46b2ee6fac1fe0`
  - viewBox: 0 0 512 512
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/ships/santa.svg`
  - SHA-256: `d397dc9f20b964c00abb047726b797c09cfef15d3d3e88198f25b591a7a51a93`
  - viewBox: 0 0 300 300
  - Extracted geometry and metadata: 44 path(s); 1 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: none
  - Match result: not-applicable
  - Licence: unresolved
- Path: `assets/images/styles/modern/ships/shooter.svg`
  - SHA-256: `c6a9e49f4cea254727420920624885e44afef0b10efe156faf29afecc210346d`
  - viewBox: 0 0 640 512
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/ships/skull-reaper.svg`
  - SHA-256: `ce2adb15e34e8f3141832ad44468573308f6b25714b1ed181c1548923dc77a2f`
  - viewBox: 0 0 512 512
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved
- Path: `assets/images/styles/modern/ships/the-machine.svg`
  - SHA-256: `e6517aabeb3997d3cdad7f026634da642c98e40f8d5a180a967b4104da4b4b36`
  - viewBox: 0 0 512 512
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: no-match
  - Licence: unresolved

## Modern WebP, CSS and SCSS

All 42 WebP files were individually hashed and inspected for format, pixel
dimensions, mode and frame count in the register. The 24 background tiles
remain owner-confirmed Iconify-derived assets with no source icon/set identity,
source geometry comparison, or licence established. The 18 space objects have
no origin statement and are `unverified`. Rasterisation does not show whether
an asset is a direct icon, an adaptation, or a generated composition.

The 14 SVGs added on 2026-12-23 carry a `data-iconify` attribute that names an
icon, such as `mdi:earth`. The attribute is a label inside the file. The path
data was not compared with the named icon, so no source or licence is recorded.

The two stylesheets in `modern/ships/` are inventoried and hashed. They contain
presentation rules and references to local sibling SVG files. They are project
code with undocumented authorship and are `unverified`. Any rights in the
referenced SVGs are tracked on those SVG records.

## Button icons of 2026-12-24

At the owner's request, five button icons were taken from Iconify, all from the
set Material Design Icons by Pictogrammers:

- `high-scores`: `mdi:trophy`
- `resume`: `mdi:play`
- `continue`: `mdi:fast-forward`
- `load-game`: `mdi:folder-open`
- `save-game`: `mdi:content-save`

The Modern files hold the unchanged geometry. The ten Futuristic files put the
same icons on the button plate of the owner's set. The licence file of the
[source repository](https://github.com/Templarian/MaterialDesign) states
Apache 2.0 for the icons and adds that some are redistributed under their own
licences. Whether one of these five is among them was not checked, so the
register keeps `license: null`. The game credits the set in its footer and in
How to play. The Retro versions are pixel bitmaps in
`js/modules/ui/retro-icons.ts`; most were reduced from the Modern icons, so they
share their open questions.

## Futuristic group

The 337 individual files are inventoried and hashed. Except for the ten button
images and five mission icons of 2026-12-24, none has a source icon, collection
or comparison record; only the mission icons have a licence record. For 184
files the register records the owner-confirmed Gemini/Iconify statement and the
exact missing source, licence, transformation and attribution evidence. The 112
files added on 2026-12-23 have no origin statement, nor do 19 of the 25 hangar
images of 2026-12-25. On 2026-12-26 the owner stated that all 3D ship renders they
supply are generated with Gemini (Nano Banana 3) from their own prompts. The
sheets of the player ships and Santa carry that statement beside the earlier one.

The mission icons (`hud-icons/mission-*.webp`) are metal renderings of
crossed-swords, missile-swarm and crowned-skull by Lorc and of crosshair and
heart-shield by Delapouite, from Game-icons.net under CC BY 3.0. The game credits
both authors in its footer and in How to play. The group is not classified as 337
independent original works.

## Audio group

The 75 files are 25 logical recordings, each in MP3, M4A and Opus formats.
On 2026-12-22 the project owner explicitly confirmed:

> All 75 audio files were generated by ChatGPT, including the exact 25 MP3 files
> imported into the repository on 2026-12-10.

All 75 records are `owner-confirmed` on that statement. It is direct
confirmation, not an inference from the earlier intention to use ChatGPT.

The import history is separate evidence. Commit `de3b387` (2026-12-10) copied
the 25 MP3 files byte for byte from the earlier JavaScript version of the game,
and earlier documentation says the M4A and Opus files were transcoded from them.
This shows how the files reached the repository, not when or how they were
generated.

No prompts, generation dates, model versions, generation records or sample
review are available. ChatGPT generation does not prove copyright ownership,
and no distribution licence is recorded, so all 75 files keep `license: null`
and `needs-licence`. OpenAI's terms are not evidence of the origin of any file.
Preserve the files and `sounds.json`; do not claim a cleared licence or absence
of third-party samples.

## Attribution and action needed

- Font Awesome: retain the embedded attribution notice in all 13 Modern HUD SVGs.
- Iconify: no source set is verified, so no set-specific credit has been
  asserted. Once a match is established, follow that set's licence and notice.
- Game-icons.net: no individual badge match is verified; do not publish generic
  credits that imply all badge identities/authors are confirmed.
- AI output: no provider output licence is assigned in the manifest.
- Resolve the conflicts and missing records listed in the JSON register before
  treating any owner-confirmed group as legally cleared. Replacement decisions
  remain for the owner; this audit did not replace assets.

Primary references checked on 2026-12-22:

- [Game-icons.net About and licence guidance](https://game-icons.net/about.html)
- [Game-icons.net Space tag](https://game-icons.net/tags/space.html)
- [Iconify icon-set licence index](https://github.com/iconify/icon-sets/blob/master/collections.md)
- [Iconify collection metadata](https://raw.githubusercontent.com/iconify/icon-sets/master/collections.json)
- [OpenAI Terms of Use, effective 2026-01-01](https://openai.com/policies/terms-of-use/)
- [Google Terms of Service](https://policies.google.com/terms)
- [Gemini Apps Help: service-specific terms apply](https://support.google.com/gemini/answer/13594961)
- [CJEU, C-598/24, originality and free creative choices](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A62024CJ0598)
- [Creative Commons Attribution 3.0 legal code](https://creativecommons.org/licenses/by/3.0/legalcode.en)
