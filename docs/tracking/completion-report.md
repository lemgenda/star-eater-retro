# Completion Report

The state of the project on the way to a production release: milestones,
evidence, blockers and release readiness. Reviewed 2026-12-24 at v0.68.0;
Sections 1 and 2 on 2026-12-25 at v0.76.4.

This report sums up. The open work itself is listed in
`docs/implementation-plan.md`, and the style contract is in
`docs/architecture/style-contract.md`, Section 1.

## 1. Milestones

No percentages are given: none of the milestones has a measure that would
support one.

| Item                      | State       | What is still missing             |
| ------------------------- | ----------- | --------------------------------- |
| A1 Style audit            | Closed      | See Section 2                     |
| A2 Visibility and colours | Checked     | Owner's review of the look (A7)   |
| A3 Animation and loading  | Checked     | Owner's review of the look (A7)   |
| A4 Weapon art, placement  | Checked     | Owner's review of the look (A7)   |
| A5 Beam origins           | Checked     | Owner's review of the look (A7)   |
| A6 Rank-10 sweep          | Checked     | Owner's review of the look (A7)   |
| A7 Review of the game     | Not started | Owner review of game and sandbox  |
| A8 Deployed loading       | Not closed  | Load and cache tests, new release |

## 2. A1 by style

- **Retro:** the game meets the contract in code; since v0.60.0 collectables and
  projectiles are pixel bitmaps; v0.63.0 paints the whole HUD in pixels.
- **Modern:** v0.60.0 gives projectiles and collectables SVG icons, drawn into
  the canvas, and v0.63.0 rebuilds the HUD in SVG and CSS. Since v0.68.0
  collectables, enemies, bosses and wrecks are SVG pictures in the page, and
  since v0.69.0 shots and beams too. v0.70.0 draws the ship as SVG, v0.71.0 the
  explosions and v0.72.0 the glows and badges as solid shapes. The owner accepted
  their look on 2026-12-25.
- **Futuristic:** v0.55.0 adds the prepared-image HUD and dialogs, 23
  collectables and four boss projectiles; v0.56.0 adds explosions; v0.57.0 adds
  animated projectiles with hits and enemy beams, and repairs 127 images;
  v0.58.0 adds icon buttons and the dialog frame with its close button; v0.59.0
  adds the player's shots, beams and ion bursts; v0.61.0 rebuilds the campaign
  HUD as the owner marked it, and v0.62.0 the Endless HUD with missions; v0.66.0
  draws the boss attacks with their prepared art.

### Game against sandbox

Since v0.76.0 the sandbox shows the game's own HUD, background, enemies, beams,
hazards, explosions, exhaust and score popups, and takes its weapon numbers from
`data/arsenal.json`. Compared on 2026-12-25 from pictures of both, side by side.
"Same" means that the two look the same in the pictures. "Code" means that both
call the same painter, without a picture of that moment.

| State                       | Retro | Modern | Futuristic |
| --------------------------- | ----- | ------ | ---------- |
| Start, HUD of the campaign  | Same  | Same   | Same       |
| HUD of Survival             | Same  | Same   | Same       |
| Progress of the ship        | Same  | Same   | Same       |
| Movement and thrust         | Same  | Same   | Same       |
| Reverse thrust              | Same  | Same   | Same       |
| Shield                      | Same  | Same   | Same       |
| Shots of the player         | Same  | Same   | Same       |
| Beam of the player          | Same  | Same   | Same       |
| Ion Pulse                   | Same  | Same   | Same       |
| Star Power                  | Same  | Same   | Same       |
| Shots and beams of enemies  | Same  | Same   | Same       |
| Explosion and hit           | Same  | Same   | Same       |
| Style change                | Same  | Same   | Same       |
| Ship until its art is ready | Code  | None   | Same       |

"None": the sandbox builds the Modern ship at once, so it has no such moment.
The comparison found one fault of the game itself, fixed in v0.76.0: the shield
could not be seen until the picture of a Futuristic ship was loaded.

On purpose the sandbox is not a game: it has no bosses, afterimages of Star Power
or sounds, its bots drift and show a health bar, and one of their attacks, the
pulse, does not exist in the game. Modern enemies and shots are drawn on its
canvas, as in the game until the page layer is loaded.

### Ship parts, weapons and loading

Looked at on 2026-12-25 for v0.76.4, in pictures drawn by the code of the game.
"Right" means as the ship layer sheet (`docs/architecture/modular-ship.md`) says.

**A2, parts and colours.** All four ships of Retro and Modern and all six of
Futuristic, at rank 5 and 10.

| What was looked at            | Retro | Modern | Futuristic         |
| ----------------------------- | ----- | ------ | ------------------ |
| Guns and beam emitter, shown  | Right | Right  | Right              |
| The same, hidden              | Right | Right  | Right              |
| Engine glow, on and off       | Right | Right  | Right              |
| Shield, on and off            | Right | Right  | Right              |
| Ion core                      | Right | Right  | Right              |
| Two hull colours              | Right | Right  | No change, planned |
| Two decal colours, and none   | Right | Right  | No change, planned |
| Light outline of a dark hull  | Right | Right  | Has no colours     |

**A3, loading.** Futuristic, with the picture of the ship blocked or held back.

| What was looked at       | Game                         | Sandbox            |
| ------------------------ | ---------------------------- | ------------------ |
| Picture cannot be loaded | Ship drawn from its parts    | The same           |
| Retries                  | Fixed: longer waits, to 30 s | Three, then stops  |
| Another design meanwhile | Loads at once (test)         | Shown at once      |
| Connection comes back    | Ship appears by itself       | After a reload     |
| Ship loads while paused  | Fixed: shown at once (test)  | Never pauses       |

**A4 and A5, mounts and beam origins.** Every mount marked on every ship, at
ranks 1, 3, 8 and 10; the beam in the running game at each of the ten ranks.

| What was looked at           | Retro | Modern | Futuristic                  |
| ---------------------------- | ----- | ------ | --------------------------- |
| Nose gun, wing guns, third   | Right | Right  | Right                       |
| Nose beam, ranks 1 to 7      | Right | Right  | Fixed: began off the nose   |
| Wing beams, ranks 8 to 10    | Right | Right  | Beside the wing on some (1) |
| Long beam                    | Right | Right  | Fixed: seams in the picture |

(1) The mount lies a little outside the wing of Comet and Shadow; the beam is
wide enough to touch it. All designs share one set of mounts, because hits must
not depend on the look.

**A6, sweep at rank 10.** Half way through, in the running game.

| Size and setting          | Retro | Modern | Futuristic |
| ------------------------- | ----- | ------ | ---------- |
| 1440 x 900                | Fixed | Fixed  | Fixed      |
| 1024 x 768, touch         | Fixed | Fixed  | Fixed      |
| 844 x 390, touch          | Fixed | Fixed  | Fixed      |
| 640 x 320, touch          | Fixed | Fixed  | Fixed      |
| 1440 x 900, Reduce motion | Right | Right  | Right      |

"Fixed": the two beams left the wing tips and crossed behind the ship. With
Reduce motion they stay straight and fade.

## 3. Validation evidence for v0.68.0

Run on 2026-12-24 on Windows, gate by gate and not as one `validate:all`
command.

| Gate                                   | Result                              |
| -------------------------------------- | ----------------------------------- |
| `npm audit`                            | 0 vulnerabilities                   |
| Types, ESLint, knip, stylelint, HTML   | No errors, no warnings              |
| `test:coverage`                        | 1,511 passed; 92.95 % lines         |
| `lint:md`                              | No issues                           |
| `build`                                | No code warnings; a timing notice   |
| `validate:w3c`                         | No errors                           |
| `validate:browser`                     | 28 of 28 scenarios, 0 problems      |

- **Test load:** with `VITEST_MAX_WORKERS=3`, on a computer that other programs
  keep busy. In two earlier full runs the bot fight of level 75 passed its 240 s
  (86 s alone), and in one the browser gate had two boss fights at 3 frames a
  second. Each passed when run by itself; the results above are from those runs.
- **Bundle size:** the main script is 498 kB; with accounts it is 541 kB, so
  that build shows Vite's size notice. Modern's objects and the staff tools are
  loaded on demand.
- **Visual review by the agent:** Futuristic HUD, dialogs and gameplay at 1280,
  768, 390 and 320 px, with Modern and Retro checked for side effects. Touch
  play and the folded windows in all styles at 844 x 390, 667 x 375, 390 x 844,
  320 x 700 and 1024 x 768 in an emulated phone. No real device was used. The
  way into Survival as a guest and as a new player (v0.67.0) at 1280, 844 x 390
  and 320 px, in Retro, with a stand-in for the Worker. Every enemy, collectable
  and two bosses in Modern, old canvas against new pictures, at 1280 and
  844 x 390 (v0.68.0).
- **Owner review:** the owner accepted the Futuristic campaign HUD and the
  Endless HUD, the controls and HUD on phones, and the Futuristic boss attacks
  with the light behind the bosses. Dialogs, gameplay and the
  Campaign HUD in Modern and Retro still wait for a review.

## 4. Assets

- 745 files; 570 are `active`, 58 need review. Totals are in
  `docs/assets/README.md`.
- 611 files have no recorded licence. The origin of 212 is unverified. An
  origin that the owner confirmed is not a licence.
- The Futuristic files in use are 14.97 MiB; the owner set the budget to
  15 MiB on 2026-12-24. The six hangar films are 5.38 MiB, with a budget of
  their own.

## 5. Decisions and files needed from the owner

The full list is in `docs/implementation-plan.md`, Phase 10. Those that hold up
the next steps:

1. **Enemy shot and beam files:** say how the 16 images replaced on 2026-12-24
were made. 2. **Futuristic HUD:** approve the look, now with the repaired
buttons and dialog window. 3. **Modern effects:** accept or replace the ion
ring, the transition ring and the boss wrecks in the SVG layer. 4. **Licences:**
the 580 files above.

## 6. Release checklist

- [ ] A1 to A8 closed with their evidence.
- [ ] Owner decisions of Section 5 recorded.
- [ ] Every gate green on the final commit, locally and in CI.
- [ ] Owner approves the visual review of all three styles.
- [ ] Owner merges and approves the deployment.
- [ ] After the deployment: public files, scores, sign-in and saved style
      checked on the live site.
