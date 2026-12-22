# Audio provenance and licensing register

**Audit date:** 2026-12-22  
**Audited branch:** `audit/a1-runtime-completion`  
**Audit basis:** repository inventory, audio configuration, loader
implementation, and Git history. 
**Overall status:** **OPEN — recorded-source rights are not yet evidenced. Do
not treat this register as a license grant or legal clearance.**

## Scope and method

The repository contains 25 distinct recorded sound-effect stems under
`assets/audio/design/`, each stored in three playback encodings: `.opus`,
`.m4a`, and `.mp3` (75 files total). The game selects the first
browser-supported encoding from the ladder in `data/sounds.json`;
`js/modules/audio/sfx/sample-bank.ts` loads the selected recording and uses
synthesized fallback patches if a recording is unavailable.

Git history records the original import in commit
[`de3b387`](https://github.com/lemgenda/star-eater-retro/commit/de3b387),
dated 2026-12-10. Its commit message states that 25 MP3s were copied
byte-for-byte from `assets/sounds/*.mp3` in `lemgenda/main` into
`assets/audio/design`. The current `main` branch no longer exposes that source
directory, and the repository search found no source credits, license files,
asset receipts, creator declarations, or per-recording provenance records.

**Important distinction:** this establishes the immediate repository lineage
of the MP3s only. It does not establish the original creator, source
website/library, purchase or download record, license version, attribution
requirements, modification rights, commercial-use rights, or whether any
recording contains third-party material. The Opus and M4A files are treated as
alternate encodings of the same named stems for register purposes; their
precise conversion provenance has not been independently evidenced in this
audit.

## Individual recording register

All 25 entries below have the same currently verified provenance status:
copied into this repository from the legacy `assets/sounds/` directory
according to the import commit; original creator/source/license are **unknown
/ not evidenced**. The described role is inferred from the filename and, where
applicable, the configured sound mapping. Each row represents the named stem
and all three encoded variants.

### AUD-001 — `boss-die`
- **In-game role or configured mapping:** Boss defeat; `boss-explode`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-002 — `boss-hit`
- **In-game role or configured mapping:** Boss takes damage; `boss-hit`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-003 — `boss-intro`
- **In-game role or configured mapping:** Boss introduction; `boss-intro`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-004 — `boss-laser-fire`
- **In-game role or configured mapping:** Boss laser attack;
`boss-laser-fire`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-005 — `boss-meteor`
- **In-game role or configured mapping:** Boss meteor attack; `boss-meteor`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-006 — `boss-spawn-release`
- **In-game role or configured mapping:** Boss summon/release; `boss-summon`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-007 — `boss-spread-fire`
- **In-game role or configured mapping:** Boss spread-fire attack;
`boss-spread-fire`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-008 — `collectable-blue-star`
- **In-game role or configured mapping:** Blue-star power-up;
`player-powerup`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-009 — `collectable-bomb`
- **In-game role or configured mapping:** Bomb collection;
`collectable-bomb`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-010 — `collectable-gold-star`
- **In-game role or configured mapping:** Star collection;
`player-collect-star`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-011 — `collectable-green-star`
- **In-game role or configured mapping:** Freeze collection;
`collectable-freeze`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-012 — `collectable-life`
- **In-game role or configured mapping:** Extra-life collection;
`collectable-life`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-013 — `collectable-purple-star`
- **In-game role or configured mapping:** Purple collectable;
`collectable-purple`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-014 — `enemy-die`
- **In-game role or configured mapping:** Enemy defeat; `enemy-die`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-015 — `enemy-frozen`
- **In-game role or configured mapping:** Enemy frozen; `enemy-frozen`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-016 — `enemy-laser`
- **In-game role or configured mapping:** Enemy laser; `enemy-laser`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-017 — `enemy-shoot`
- **In-game role or configured mapping:** Enemy firing; `enemy-shoot`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-018 — `player-die`
- **In-game role or configured mapping:** Player defeat; `player-die`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-019 — `player-hit`
- **In-game role or configured mapping:** Player damage; `player-hit`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-020 — `player-thrust`
- **In-game role or configured mapping:** Continuous ship thrust loop;
`thrust`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-021 — `power-up-ion-pulse`
- **In-game role or configured mapping:** Ion-pulse power-up;
`power-up-ion-pulse`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-022 — `power-up-radar`
- **In-game role or configured mapping:** Radar power-up; `power-up-radar`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-023 — `power-up-shield`
- **In-game role or configured mapping:** Shield power-up; `power-up-shield`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-024 — `ui-click`
- **In-game role or configured mapping:** UI click; `ui-click`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

### AUD-025 — `ui-game-over`
- **In-game role or configured mapping:** Game-over UI cue; `ui-game-over`
- **Encodings:** MP3, M4A, Opus
- **Source or creator:** Legacy `assets/sounds/`; original source unknown
- **License or clearance:** **Unverified**

## Evidence status and required closure evidence

- **Immediate import lineage**
- Current finding: Import commit identifies legacy path and byte-identical
MP3 copy
- Closure requirement: Preserve commit reference; recover original asset
history if possible

- **Original author / rights holder**
  - Current finding: Not identified
- Closure requirement: Written creator/rights-holder identification for each
stem or a documented common source pack

- **Original source**
  - Current finding: Not identified
- Closure requirement: Exact URL, library/product name, pack title, and
asset identifier for each stem

- **License grant**
  - Current finding: Not found
- Closure requirement: License name and version, dated terms or receipt, and
evidence the grant covers this project

- **Commercial use / distribution**
  - Current finding: Not evidenced
- Closure requirement: Confirm game distribution, public hosting,
monetization, and redistribution are permitted

- **Attribution / notices**
  - Current finding: Not evidenced
- Closure requirement: Record exact required credit text and include it in
the appropriate in-game or repository notices

- **Derivative / encoding rights**
  - Current finding: Not evidenced
- Closure requirement: Confirm editing, trimming, normalization, and
MP3/AAC/Opus encoding are permitted

- **Third-party content / samples**
  - Current finding: Not assessed from listening alone
- Closure requirement: Rights-holder/source declaration or a documented
content review; filename and sound alone cannot establish originality

- **Variant lineage**
- Current finding: Same stem names and playback role; conversion details not
verified
- Closure requirement: Record source master checksum and conversion
tool/settings for each generated format

## Closure workflow

For each AUD ID, add these fields when evidence is recovered:

- **Creator / rights holder**
- **Original source URL and asset ID**
- **Source pack / product and acquisition date**
- **License name, version, URL, and archived copy or receipt**
- **Permitted uses:** commercial, public web distribution, game embedding,
  modification, and redistribution
- **Restrictions:** attribution, share-alike, non-commercial, no-derivatives,
  seat/user limits, or other conditions
- **Required attribution text**
- **Original master filename and SHA-256**
- **Derived file names, conversion tool/version, settings, and SHA-256**
- **Reviewer, review date, and decision**

Do not mark an entry cleared based only on a filename, an old commit message,
a web search result, or the fact that the sound has been used previously. A
license must be tied to the actual recording or source pack and to the rights
holder's grant.

## Interim risk treatment

Until the evidence is supplied and reviewed, all 25 recorded stems should
remain marked **UNVERIFIED**. If the rights cannot be established, replace the
affected recording with a newly commissioned/original recording or a clearly
documented sound from a suitable licensed library. The existing synthesized
fallback in `js/modules/audio/sfx/patches.ts` can be used as a temporary
fallback where its sound quality and gameplay behavior are acceptable, but
confirm that runtime configuration can disable the recorded sample for that
entry.

## Related implementation references

- `data/sounds.json` — active sound-to-file mapping, format ladder, gain and
  playback limits.
- `js/modules/audio/sfx/sample-bank.ts` — recorded asset discovery, loading
  and synthesized fallback behavior.
- `js/modules/audio/sfx/patches.ts` — procedural fallback sound recipes.
- `data/music.json` and `js/modules/audio/music/score.ts` — procedural music
  data and playback compilation; outside this 25-recording inventory.
- Import commit:
[`de3b387`](https://github.com/lemgenda/star-eater-retro/commit/de3b387).
