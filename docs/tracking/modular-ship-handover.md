# Modular Ship and Visual Styles: Handover

> **Historical record of 2026-12-14 (v0.52.0).** The current handover is
> `docs/SHIP-ARCHITECTURE-HANDOVER.md` and the open work is in
> `docs/MODULAR-SHIP-PROJECT-COMPLETION-CHECKLIST.md`. Three points below no
> longer hold: the sprite counts and asset statistics (Sections 5 and 7), the
> origin of the wing beams (PR #95), and the extra blasters, which fire since
> PR #98 (Section 12).

The closing report of the modular ship prompt pack
(`docs/modular-ship-prompt-pack.md`, Stages 0 to 13), written in Stage 13
on 2026-12-14 for the owner's final review. Every number here was
measured on branch `claude/modularship-completion-audit-463369`; the
changelog in `README.md` (v0.39.0 to v0.52.0) has the detail of each
stage.

## 1. Stages and Commits

| Stage | Version | Commit    | Delivered                          |
| ----- | ------- | --------- | ---------------------------------- |
| 0     | 0.39.0  | `844e22a` | Asset inventory and manifest       |
| 1     | 0.39.1  | `eed57a8` | Owner decisions in the design spec |
| 2     | 0.40.0  | `c9f4d73` | Presentation style architecture    |
| -     | 0.41.0  | `2e79489` | Retro and Futuristic sprite sets   |
| 3     | 0.42.0  | `1a8c1aa` | One Endless run per player         |
| 4     | 0.43.0  | `211263d` | Collectable ship components        |
| 5     | 0.44.0  | `d2762dd` | Endless damage resolution          |
| 6     | 0.45.0  | `517204d` | Weapon mastery tracks and unlocks  |
| 7     | 0.46.0  | `5a4592f` | Modular ship layer system          |
| 8     | 0.47.0  | `9f1ed76` | Style selection and access         |
| 9     | 0.48.0  | `af02253` | Retro 8-bit style                  |
| 10    | 0.49.0  | `cdcbba2` | Modern 2D style                    |
| 11    | 0.50.0  | `0a750a0` | Futuristic 3D style                |
| 12    | 0.51.0  | `84d380e` | Animation, atmosphere and audio    |
| 13    | 0.52.0  | this one  | Integration audit and this report  |

## 2. Architecture

- **Simulation and presentation stay apart.** Systems in
  `js/modules/simulation/` own the world; rendering, audio and UI only
  read it and listen to its events. A style changes art, fonts, panels
  and how sounds are made, never hitboxes, damage, speed, spawns or
  progression (`tests/dom/presentation-styles.test.ts`, "style
  independence").
- **Styles.** Ids in `shared/visual-styles.ts`. `asset-registry.ts`
  overlays each style's folder `assets/images/styles/<style>/` on
  today's art in `assets/images/design/`, per asset, loaded lazily;
  `sprite-cache.ts` multiplies the gameplay colour onto greyscale art.
  Retro draws the arena into a 640 x 360 pixel buffer. Page themes are
  CSS tokens on `body[data-style]` (`--font-ui`, `--radius`,
  `--style-frame-shadow`).
- **Access.** Rights `styleModern` (Pilot and up) and `styleFuturistic`
  (Ace and up) in `shared/accounts-contract.ts`; `permittedStyle` falls
  back to the best allowed style. `StylePresenter` checks the choice on
  every load; the profile field `visualStyle` (migration `0009`) keeps a
  signed-in choice, the device setting a signed-out one.
- **Ship layers.** `ship-layers.ts` derives five layers (engine, beam
  weapon, projectile weapon, shield emitter, decal) and their ten
  variations from levels and ranks; `ship-module-painter.ts` draws them
  at the mounts of `ship-mounts.ts` with one ship transform.
- **Audio.** One event map, `audio-director.ts`; every sound keeps one
  meaning, and Retro swaps recordings for chip patches.

## 3. Gameplay Changes

- **One Endless run per player** (Stage 3): it holds components,
  unlocks, perks and weapon mastery. A new run is a separate, confirmed
  action; badges, achievements, statistics and scores stay on the
  account.
- **Components** (Stage 4): six, with caps in `data/endless.json`:
  structural integrity 1000, armour plating 9, shield generators 10,
  manoeuvring thrusters 0.5, ammo magazine 1000, energy cell 5000.
  Collectables use decimal rarity and eligibility; a pickup whose
  component is at its cap is refused. Hull Plate and Shield Upgrade no
  longer spawn. Snapshot format 2.
- **Damage** (Stage 5): one resolution for Endless; the shield absorbs
  only while the Shield power-up is active (O-01).
- **Campaign unchanged.** The campaign spawn table, levels, bosses and
  scoring keep their values: `tests/unit/spawn-table.test.ts`,
  `tests/unit/tracking-manifests.test.ts` and
  `tests/integration/simulation.test.ts` pass (Section 10).

## 4. Weapon and Component Progression

Ten mastery ranks per track (`masteryRanks` in `data/arsenal.json`).

| Weapon      | Stat tracks | Milestones                       |
| ----------- | ----------- | -------------------------------- |
| StarBlaster | 4           | inner wing (3), third nose (10)  |
| Nose Beam   | 8           | Dual Laser (8), rear sweep (10)  |
| Ion Pulse   | 5           | reach (10), secondary pulse (10) |
| Star Power  | 2           | -                                |
| Capacitor   | 1           | -                                |
| Regulator   | 1           | -                                |
| Rear Jets   | 1           | -                                |

Milestones name the track rank that adds them, from the `milestones`
of each weapon in `data/arsenal.json`. The Alien Laser unlocks the Nose
Beam. Goals stay provisional (D-07).

## 5. Styles

| Style      | Who          | Sprites                   | Page theme       |
| ---------- | ------------ | ------------------------- | ---------------- |
| Retro      | everyone     | 49 pixel, one 2-unit grid | Press Start 2P   |
| Modern     | Pilot and up | 32 flat cel-shaded        | Exo 2, rounded   |
| Futuristic | Ace and up   | 49 pre-rendered           | Exo 2, cyan glow |

A signed-out player sees only Retro. Retro also plays chip sound
effects and steps its animation at 12 frames per second.

## 6. Access Rules

| Tier      | Styles                    |
| --------- | ------------------------- |
| Tourist   | Retro                     |
| Pilot     | Retro, Modern             |
| Ace       | Retro, Modern, Futuristic |
| Moderator | Retro, Modern, Futuristic |

Checked by `tests/unit/style-access.test.ts`,
`tests/dom/style-picker.test.ts` and `tests/unit/futuristic-style.test.ts`.
Saved choices: device setting signed out, profile signed in. A revoked
right falls back to the best allowed style and returns to the choice
when the right returns. An unknown or missing saved id reads as the
default; the Worker refuses a style above the tier and reads a removed
id as no choice (`server/leaderboard/test/profile.test.ts`).

## 7. Asset Statistics

From `docs/assets/asset-manifest.json`, 293 entries, 4764 KiB:

- **By type:** 81 WebP, 76 SVG, 51 PNG, 25 each of Opus, AAC and MP3,
  6 WOFF2, 1 TTF, 1 ICO, 2 licence texts.
- **By licence:** 165 project-owned, 44 CC BY 4.0 (Font Awesome Free),
  9 OFL 1.1 (fonts), 75 without a record (the sounds, below).
- **By status:** 187 keep, 31 adapt, 75 needs-licence; 290 active,
  2 unused (the two licence texts), 1 duplicate (`hud-top-star.svg`).
- **Every entry has a source and at least one style.**
- **Style folders:** Retro 49 files, 15 KiB; Modern 32 files, 155 KiB;
  Futuristic 49 files, 556 KiB (budget 1.5 MiB).

## 8. New and Changed Assets, Sources and Licences

- **201 files added** since v0.38.0, among them 130 style sprites, 6
  design SVGs for the new collectables, 5 Exo 2 files and 3 reference
  sheets (not game assets).
- **Sprites** are made by the project's own tool from its own designs
  (`tooling/sprite-art/`, `render.py OUT_DIR retro|modern|futuristic`):
  project-owned.
- **Exo 2** by Natanael Gama, OFL 1.1, from `@fontsource/exo-2` 5.3.1,
  licence in `assets/fonts/exo-2-ofl.txt`.
- **Font Awesome Free** icons stay under CC BY 4.0 with attribution.

## 9. Animation, Audio and Customisation

- Retro steps animation at 12 fps; positions still move every frame.
- Seven synth sounds since v0.51.0 so the player's own events never
  borrow an enemy's sound; effects capped at 600 particles, 48 rings, 32
  popups; the frozen arena is redrawn at most every 250 ms.
- Reduce motion: no shake, flicker or tumble, a quarter of the
  particles, a soft flash; the starfield stops.
- Customisation: hull and decal colours tint the layers (D-15), the
  Ion Pulse ring takes the decal glow, and the style choice is a radio
  group in Settings.

## 10. Test and Build Results

Run on 2026-12-14 on this branch; Section 12 lists what could not run.

- Stage 13 audit suites, 323 of 323 tests passed in 20 files:

  | Area                   | Test files and passed tests          |
  | ---------------------- | ------------------------------------ |
  | Components and rarity  | `components` 19, `spawn-table` 13    |
  | Mastery and milestones | `mastery` 15, `weapon-mastery` 15    |
  | Weapons and unlocks    | `star-blaster` 15, `nose-beam` 15    |
  | Ion Pulse              | `power-mastery` 8                    |
  | Run reset and continue | `endless-run` 11, `save-tokens` 5    |
  | Damage                 | `damage-resolution` 22, `balance` 13 |
  | Perks                  | `perks` 12, `endless-balance` 8      |
  | Campaign unchanged     | `simulation` 94, `progression` 18    |
  | Level clears           | `level-clear` 6                      |
  | Style access           | `style-access` 13, `style-picker` 4  |
  | Assets and layers      | `asset-manifest` 4, `ship-layers` 13 |

- `npm run validate:all`, run twice; the second run's results:
  - `npm audit`: 0 vulnerabilities.
  - `check`: types, ESLint, knip, stylelint and html-validate clean;
    937 of 937 tests passed.
  - `test:coverage`: two tests the pack never touched timed out with the
    CPU 74 % busy with other work (the text-hygiene scan at 6.1 s of
    5 s, the level 75 bot fight at 250 s of 240 s); rerun at once,
    937 of 937 passed, 91.05 % of lines covered.
  - `lint:md`: 0 issues. `build`: built.
  - `validate:w3c`: did not run, no Java on this machine.
  - `validate:browser`: did not run, no Playwright Chromium installed.
  - Both run in CI through `.github/workflows/full-validation.yml`.
- Browser, dev preview: Retro arena running with its sprites; the 13
  sampled sprites (hull, the four enemy families, three bosses, a
  projectile, four pickups) loaded and tinted in every style through
  the game's own sprite cache; the Game Over dialog in Modern and
  Futuristic; no console error.

## 11. Missing Assets

Briefs in `docs/assets/asset-generation-briefs.md`:

- **Modern M-1 to M-5:** ship layer art, arena background, explosion
  flipbooks, the 17 drawn collectables, badges.
- **Futuristic F-1 to F-6:** hull, ship layers, enemies and bosses,
  explosions, skill effects and background, which need a 3D package.
- **Retro:** ship layer art; the badges and HUD icons keep today's art.
- **Recordings** for the seven synth-only sounds of v0.51.0.

## 12. Open Decisions and Known Limits

- **D-16, sound licences:** the 25 recordings (75 files) came from the
  JavaScript version with no author or licence recorded.
- **Mount approval (Stage 7):** the mounts now sit on the hull design
  (v0.50.0), but the wing beams still start where the simulation puts
  them (`x 0.5, y ±0.5`), and the extra blasters fire nothing; moving
  them changes gameplay and needs the owner.
- **D-07, mastery goals:** provisional; the bot never fires the Nose
  Beam, so the beam and Regulator goals have no measurement.
- **`Futuristic3D.jpg`** is not in the repository; the style sheet
  stood in for it.
- **Retro's final scale** is not a whole number of screen pixels on
  most screens.
- **Tourist style first:** a Pilot or Ace sees Retro until `GET /me`
  answers.
- **No TTF fallback** for Exo 2.
- **Gates not run here:** the W3C checker (no Java) and the browser
  gate (no Playwright browser) run in CI
  (`.github/workflows/full-validation.yml`).

## 13. Branch Status

All work is on `claude/modularship-completion-audit-463369`, pushed
after each stage. `main` already holds the branch up to Stage 12 by the
owner's merge; Stage 13 waits for the owner's final review and merge.
No agent wrote to `main`.
