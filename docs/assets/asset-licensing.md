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
    confirmation, 2026-12-22; on the account of the owner and without other
    recordings, 2026-12-26); no generation records, and rights remain
    unresolved.
- Group: Badge icons
  - Files: 32
  - File types: 32 SVG
  - Status and finding: Icons by Delapouite from Game-icons.net (CC BY 3.0),
    each compared with its original on 2026-12-26.
- Group: Futuristic
  - Files: 269
  - File types: 269 WebP
  - Status and finding: 242 owner-confirmed as Gemini generation from the prompts
    of the owner; for those based on Iconify the source icon, set, licence and
    transformation remain unresolved. 27 partially verified: 22 made in this
    project from art of the owner or from Material Design Icons, such as the
    pictures of the start screen and the logo, and five mission icons rendered
    from Game Icons (CC BY 3.0). Six of the 25 hangar images are stills of the
    films below.
- Group: Films
  - Files: 25
  - File types: 25 MP4
  - Status and finding: Six for the hangar, converted on 2026-12-25, and 18 cut
    scenes, converted on 2026-12-26, from films the owner supplied.
    Owner-confirmed on 2026-12-26: made in Canva from the prompts of the owner
    and images generated with Gemini (Nano Banana 3). No licence is recorded.
    The film before the start screen was made in this project on 2026-12-26 from
    a picture the owner supplied and from drawings of the game: partially
    verified. The owner stated on 2026-12-27 that the picture was made with
    Gemini.
- Group: Modern
  - Files: 140
  - File types: 98 SVG, 42 WebP
  - Status and finding: 45 images owner-confirmed as an Iconify source group,
    except Santa (Gemini); 13 HUD SVGs partially verified through embedded Font
    Awesome Free notices; 18 space objects owner-confirmed on 2026-12-26
    (Gemini); 14 files of seven game mode icons, partially verified: ten from
    Game Icons (CC BY 3.0) and four from Material Design Icons; 5 button icons
    from Material Design Icons, and the gift of the Santa ship and the Present
    from Ant Design Icons, partially verified. 30 icons of projectiles and
    collectables from Phosphor, Material Design Icons, Font Awesome 6, Fluent
    UI, Game Icons and Emoji One, partially verified. Five mission icons from
    Game Icons (CC BY 3.0), partially verified. The Retro bitmaps in
    `js/modules/render/retro-collectables.ts` and `retro-projectiles.ts` show
    the same subjects and share their open questions.
- Group: Retro space objects
  - Files: 18
  - File types: 18 WebP
  - Status and finding: Added on 2026-12-23. Owner-confirmed on 2026-12-26:
    Gemini (Nano Banana 3), from the prompts of the owner.
- Group: **Total**
  - Files: **559**

Register statuses: **415 owner-confirmed** (75 audio, 235 Futuristic, 63
Modern, 18 Retro, 24 films), **112 partially-verified** (77 Modern, among them
13 HUD SVGs with an embedded Font Awesome Free 7.1.0 notice, 34 Futuristic, and
the opening film) and **32 verified** (the badge icons). None is unverified. In
the asset manifest, 487 of these files keep `license: null` and
`needs-licence`; the 13 Font Awesome files record `CC-BY-4.0`, and 59 files from
Game Icons record `CC-BY-3.0`. No Iconify set or other Game-icons icon is
marked verified because source-asset comparison was unavailable. No file is
treated as licensed without a recorded licence, and none is recorded as legally
cleared. `requires-replacement` is not assigned: provenance uncertainty alone
is not a decision to replace an asset.

## Statement of the owner

On 2026-12-28 the owner decided on the licence of their own art:

> The pictures and films marked as the owner's were made by the owner with Gemini
> and Canva from the owner's own prompts. All rights reserved, as far as the terms
> of those tools and the law allow. Icons from other authors keep their own
> licences.

It covers the `owner-confirmed` files made with Gemini or Canva. It does not cover
icons of other authors, or the sounds, which will be replaced. The owner also
stated that no film contains stock material of Canva and that no picture of
somebody else was used as a template. The files keep `license: null` and
`needs-licence`, because no licence is granted to others and the terms of the
tools were not checked for each file. The statement is a decision of the owner,
not a legal clearance.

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
for the 42 Modern WebP files. 96 files that nothing loaded were deleted on
2026-12-26, and their records with them.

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

## Badge icons from Game Icons

All 32 files in `assets/images/badge-icons/` are icons by Delapouite from
Game-icons.net. On 2026-12-26 each was drawn beside the file of the same name in
the repository `game-icons/icons`; none differs in shape. The `license.txt` there
puts this author under CC BY 3.0 and asks for credit. The game gives it under
"How to play" and under the play field, and `legal.html` repeats it.

## Enemy and boss icons

The 21 files `enemy-*.svg` and `boss-*.svg` in `assets/images/design/` were
replaced on 2026-12-26 with the icons the owner chose. The path data of each was
matched with the icon of this name in the Iconify copy of its set, and the
folder of the author in the repository `game-icons/icons` gives the author:

| Unit | Icon | Author or set | Licence |
| --- | --- | --- | --- |
| Rammer | asteroid | Delapouite | CC BY 3.0 |
| Shooter | shuttle-space | Font Awesome Free 6 | CC BY 4.0 |
| Beam Shooter | defense-satellite | Delapouite | CC BY 3.0 |
| Destroyer | spider-bot | Delapouite | CC BY 3.0 |
| Meteor Commander | burning-meteor | Lorc | CC BY 3.0 |
| Skull Reaper | grim-reaper | Lorc | CC BY 3.0 |
| The Machine | missile-mech | Lorc | CC BY 3.0 |
| Biohazard Titan | poison-gas | Lorc | CC BY 3.0 |
| Cosmic Horror | tentacles-skull | Lorc | CC BY 3.0 |

The credits in the game and in `legal.html` already name both sets and both
authors. The Retro bitmaps in `js/modules/render/retro-units.ts` are drawn after
these icons, so the same credit covers them. The Cosmic Horror was until then a
turned brand icon of Font Awesome, the emblem of the Rebel Alliance, which is a
trademark of others; no file of the game carries it any more.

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

When compared, the path data of each file was identical to a file under `assets/images/branding/`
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

- Path: `assets/images/styles/modern/collectables/engine_parts.svg`
  - SHA-256: `4a09b3bd4c2ae4abd8bcdb93be8fd1c3acc069ae138cc03e8130b97f77d6275e`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 14 path(s); 0 group(s); 0 clipPath(s); 0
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
- Path: `assets/images/styles/modern/collectables/shield_generator.svg`
  - SHA-256: `5dd94050ea62754be0d2d121dfda931b635e98167037412123e2681f6dab7498`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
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
  - SHA-256: `1bcc3dbe9edcf75b94b2255ca009103dab4c7288fe089e5eabc7f3eca10505d1`
  - viewBox: 0 0 512 512
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: exact-geometry (`game-icons:flag-objective`)
  - Licence: CC-BY-3.0
- Path: `assets/images/styles/modern/hud/hud-icons/hotseat-coop-hud.svg`
  - SHA-256: `74ab8008ceb6a42ca654e7563e310de7ac0dec3fef245af045d1c82d8adbde32`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: exact-geometry (`mdi:sofa`)
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/hud-icons/network-coop-hud.svg`
  - SHA-256: `349b5da1aff967757743faa793ea571ac4fc10ff3818485dc6723d1012e4c1bb`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: exact-geometry (`mdi:account-group`)
  - Licence: unresolved
- Path: `assets/images/styles/modern/hud/hud-icons/lemnet-home-team-hud.svg`
  - SHA-256: `1105d4c38a978b1a791ec02e4db89901efffd6250291d48f89e23bbf4ff568e5`
  - viewBox: 0 0 512 512
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: exact-geometry (`game-icons:vintage-robot`)
  - Licence: CC-BY-3.0
- Path: `assets/images/styles/modern/hud/hud-icons/lemnet-hud.svg`
  - SHA-256: `71496a2ef000e1b18b521e4112bf646a7a47571900dbe63d8700319f7d9757f7`
  - viewBox: 0 0 512 512
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: exact-geometry (`game-icons:mecha-head`)
  - Licence: CC-BY-3.0
- Path: `assets/images/styles/modern/hud/hud-icons/lemnet-team-hud.svg`
  - SHA-256: `67b3934e5df1398a83ee74f4ae6b8ef63f3ff4656e3df94c0086ac0cae046c2c`
  - viewBox: 0 0 512 512
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: exact-geometry (`game-icons:artificial-hive`)
  - Licence: CC-BY-3.0
- Path: `assets/images/styles/modern/hud/hud-icons/survival-hud.svg`
  - SHA-256: `60d2a8de773ebd243d92be435c05ed32b3636b9d45ed4fb9417c81765f163821`
  - viewBox: 0 0 512 512
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: exact-geometry (`game-icons:skull-shield`)
  - Licence: CC-BY-3.0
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
  - SHA-256: `1bcc3dbe9edcf75b94b2255ca009103dab4c7288fe089e5eabc7f3eca10505d1`
  - viewBox: 0 0 512 512
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: exact-geometry (`game-icons:flag-objective`)
  - Licence: CC-BY-3.0
- Path: `assets/images/styles/modern/hud/icon-buttons/close.svg`
  - SHA-256: `9c8677592fef9cbad0c022854dfe1808d01662dc10e5566553a8562b42254565`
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
  - SHA-256: `74ab8008ceb6a42ca654e7563e310de7ac0dec3fef245af045d1c82d8adbde32`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: exact-geometry (`mdi:sofa`)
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
  - SHA-256: `349b5da1aff967757743faa793ea571ac4fc10ff3818485dc6723d1012e4c1bb`
  - viewBox: 0 0 24 24
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: exact-geometry (`mdi:account-group`)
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
- Path: `assets/images/styles/modern/hud/icon-buttons/lemnet-home-team.svg`
  - SHA-256: `1105d4c38a978b1a791ec02e4db89901efffd6250291d48f89e23bbf4ff568e5`
  - viewBox: 0 0 512 512
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: exact-geometry (`game-icons:vintage-robot`)
  - Licence: CC-BY-3.0
- Path: `assets/images/styles/modern/hud/icon-buttons/lemnet-team.svg`
  - SHA-256: `67b3934e5df1398a83ee74f4ae6b8ef63f3ff4656e3df94c0086ac0cae046c2c`
  - viewBox: 0 0 512 512
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: exact-geometry (`game-icons:artificial-hive`)
  - Licence: CC-BY-3.0
- Path: `assets/images/styles/modern/hud/icon-buttons/lemnet.svg`
  - SHA-256: `71496a2ef000e1b18b521e4112bf646a7a47571900dbe63d8700319f7d9757f7`
  - viewBox: 0 0 512 512
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: exact-geometry (`game-icons:mecha-head`)
  - Licence: CC-BY-3.0
- Path: `assets/images/styles/modern/hud/icon-buttons/survival.svg`
  - SHA-256: `60d2a8de773ebd243d92be435c05ed32b3636b9d45ed4fb9417c81765f163821`
  - viewBox: 0 0 512 512
  - Extracted geometry and metadata: 1 path(s); 0 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: currentColor
  - Match result: exact-geometry (`game-icons:skull-shield`)
  - Licence: CC-BY-3.0
- Path: `assets/images/styles/modern/ships/santa.svg`
  - SHA-256: `d397dc9f20b964c00abb047726b797c09cfef15d3d3e88198f25b591a7a51a93`
  - viewBox: 0 0 300 300
  - Extracted geometry and metadata: 44 path(s); 1 group(s); 0 clipPath(s); 0
    transform(s); fill/stroke: none
  - Match result: not-applicable
  - Licence: unresolved

## Modern WebP

All 42 WebP files were individually hashed and inspected for format, pixel
dimensions, mode and frame count in the register. The 24 background tiles
remain owner-confirmed Iconify-derived assets with no source icon/set identity,
source geometry comparison, or licence established. The 18 space objects have
no origin statement and are `unverified`. Rasterisation does not show whether
an asset is a direct icon, an adaptation, or a generated composition.

## Game mode icons of 2026-12-28

The 14 icons of 2026-12-23 named an Iconify icon but were other drawings of
unknown origin. The owner chose these in their place, for all three styles:

- Campaign: `game-icons:flag-objective`, by Delapouite
- Survival: `game-icons:skull-shield`, by Lorc
- Home Team: `mdi:sofa`
- Team: `mdi:account-group`
- LemNet: `game-icons:mecha-head`, by Delapouite
- LemNet Home Team: `game-icons:vintage-robot`, by Lorc
- LemNet Team: `game-icons:artificial-hive`, by Lorc

Modern uses the outlines unchanged. The buttons of the Futuristic start screen
were drawn in this project around them. The Futuristic HUD icons are metal
renderings above the wings of the earlier pictures, which came from Gemini, so no
licence is recorded for those seven. The Retro bitmaps are redrawn by hand after
the same icons. Game Icons is CC BY 3.0; Material Design Icons states Apache
2.0. Both are credited in the game and in the legal pages.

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

## Start screen of 2026-12-26

The cockpit picture is the owner's, generated with Gemini from their own prompt
and converted to WebP here. The console buttons are drawn plates. 22 of the 37
carry an icon shape traced from a button of the owner's set, and keep the origin
and the open questions of that file. The other 15, the Futuristic and Modern
switches, the Modern button plates and the two Modern mute icons were drawn in
this project. No licence is recorded for any of them.

## Logo of 2026-12-26

The two Futuristic files are the owner's logo, with cleaned edges and, on the
wide one, larger words. How the owner made it is not recorded. The two Modern
files were drawn in this project after it. No licence is recorded for any of
the four; all are partially-verified.

## Futuristic group

The 325 individual files are inventoried and hashed. Except for the ten button
images and five mission icons of 2026-12-24, none has a source icon, collection
or comparison record; only the mission icons have a licence record. For 142
files the register records the owner-confirmed Gemini/Iconify statement and the
exact missing source, licence, transformation and attribution evidence. The 93
files added on 2026-12-23 and eight of 2026-12-24 have no origin statement, nor
do 19 of the 25 hangar images of 2026-12-25. On 2026-12-26 the owner stated that
all 3D ship renders they supply are generated with Gemini (Nano Banana 3) from
their own prompts. The sheets of the player ships and Santa carry that statement
beside the earlier one.

The mission icons (`hud-icons/mission-*.webp`) are metal renderings of
crossed-swords, missile-swarm and crowned-skull by Lorc and of crosshair and
heart-shield by Delapouite, from Game-icons.net under CC BY 3.0. The game credits
both authors in its footer and in How to play. The group is not classified as 323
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
review are available. ChatGPT generation does not prove copyright ownership, and
no distribution licence is recorded, so all 75 files keep `license: null` and
`needs-licence`. OpenAI's terms are not evidence of the origin of any file.
Preserve the files until the owner approves their deletion; do not claim a
cleared licence or absence of third-party samples.

## Attribution and action needed

- Font Awesome: retain the embedded attribution notice in all 13 Modern HUD SVGs.
- Iconify: no source set is verified, so no set-specific credit has been
  asserted. Once a match is established, follow that set's licence and notice.
- Game-icons.net: the badge and mission icons need the credit the game shows.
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
