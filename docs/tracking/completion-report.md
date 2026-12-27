# Completion Report

The state of the project on the way to a production release: milestones,
evidence, blockers and release readiness. Reviewed 2026-12-26 at v0.81.0;
Sections 2 and 2.1 on 2026-12-25 at v0.76.6.

This report sums up. The open work itself is listed in
`docs/implementation-plan.md`, and the style contract is in
`docs/architecture/style-contract.md`, Section 1.

## 1. Milestones

No percentages are given: none of the milestones has a measure that would
support one.

| Item                      | State       | What is still missing             |
| ------------------------- | ----------- | --------------------------------- |
| A1 Style audit            | Closed      | See Section 2                     |
| A2 Visibility and colours | Closed      | Look approved on 2026-12-25       |
| A3 Animation and loading  | Closed      | Look approved on 2026-12-25       |
| A4 Weapon art, placement  | Closed      | Look approved on 2026-12-25       |
| A5 Beam origins           | Closed      | Look approved on 2026-12-25       |
| A6 Rank-10 sweep          | Closed      | Look approved on 2026-12-25       |
| A7 Review of the game     | Approved    | Owner's look at the sandbox       |
| A8 Deployed loading       | Closed      | See Section 2.1                   |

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

### Visual review of the whole game

Looked at on 2026-12-25 for v0.76.5 in Chromium, with a signed-in test account.
Expected: nothing cut off, covered, out of place or in the wrong style, and no
error or failed request. The console and the network were clean in every case.
"Right" means seen as expected; "Fixed" means corrected in v0.76.5.

| Size              | State                 | Retro     | Modern | Futuristic  |
| ----------------- | --------------------- | --------- | ------ | ----------- |
| 1440 x 900        | 25 windows            | Right     | Right  | Right       |
| 768 x 1024        | 25 windows            | Right     | Right  | Right       |
| 390 x 844         | 25 windows            | Fixed (1) | Right  | Right       |
| 320 x 568         | 25 windows            | Fixed (2) | Right  | Fixed (2)   |
| 1440 x 900        | Play, powers, hit     | Fixed (3) | Fixed  | Fixed       |
| 1366 x 650        | Play field            | Fixed (3) | Fixed  | Fixed       |
| 1024 x 768, touch | Play, notice          | Right     | Right  | Right       |
| 844 x 390, touch  | Play, boss, notice    | Right     | Right  | Right       |
| 568 x 320, touch  | Play, boss, notice    | Fixed (4) | Fixed  | Fixed       |
| 1280 x 860        | All five bosses       | Right     | Right  | Right       |
| 1280 x 860        | Six designs, rank 9   | -         | -      | Right       |
| 1280 x 860        | Style changed in play | Right     | Right  | Phase 7 (5) |

1. The request to turn the phone was in the system font, and the statistics of
   the profile touched the right edge.
2. Form fields touched the right edge of the window, and the numbers of the
   profile were past it. In Futuristic the name of the style was cut off there.
3. The ship stopped before the side of the frame, and the red tint with it.
4. The radar and the pause button covered a notice.
5. Plain shapes until the pictures are loaded, for about a second.

- **Retro scaling:** the canvas is drawn with hard pixels (`pixelated`), on one
  grid for ships, enemies and effects.
- **Exo 2:** Modern and Futuristic load it from the site; `system-ui` stands in
  until then, and nothing is cut off with it.
- **Pause window in a run:** the Save button had lost its icon in Retro and the
  layout of its label in all styles; fixed. The first pass opened this window
  without a run, where the button is hidden, and missed it.
- **Croatian:** all windows in Retro and Futuristic too. One button label broke
  without a hyphen; fixed.
- **Not filled:** the windows for perks, staff tools, saves, "Game over" and "The
  End" were opened without the content of a real run.
- **Phone of the owner:** hangar, play and windows in all three styles, no other
  fault than the Save button (2026-12-25). The version on it was not noted, so
  the fixes of v0.76.5 are still to be seen there.
- **Not seen:** Safari and Firefox (Firefox and WebKit were tested later, with
  v0.82.1; Section 6).
- **For the owner:** the scenes in the windows "Game over" and "The End" show the
  old plain ship in all styles, not the ship of the player.

### 2.1 Loading and cache (A8)

Measured on 2026-12-25 on the live site, signed out, in a desktop window.

| Visit  | Page loaded | Title ready | Files from the network | Data   |
| ------ | ----------- | ----------- | ---------------------- | ------ |
| First  | 2.1 s       | 2.4 s       | 99 of 100              | 871 kB |
| Second | 0.5 s       | 1.4 s       | 12 of 105              | 340 kB |
| Third  | 0.4 s       | 1.3 s       | 5 of 96                | 107 kB |

The new files of a later visit are background pictures, picked at random.

- **Cache:** the page itself is never kept, scripts and styles for a month,
  pictures and fonts for a year. Sounds were kept for an hour; since v0.76.6
  it is a year, seen on the live site on 2026-12-25.
- **Start in Futuristic:** at 10 Mbit/s with a local server the style was ready
  after 10.0 s at v0.76.5 and 8.9 s now, one run each. The plain white ship at
  the start is gone. Until the style is ready the game shows the style before it.
- **Files that fail:** with every picture blocked during a start, the ship,
  enemies, collectables, buttons and dials came back within five seconds of the
  end of the fault. A lost script shows "The game data failed to load", and a
  reload works.
- **Not covered:** frames of the HUD that come from the stylesheet stay away
  until the page is loaded again; the browser decides that. The numbers stay readable.
- **New builds:** the host fetched the last two builds by itself; they were live
  71 and 91 seconds after they were made.

## 3. Validation evidence for v0.81.0

Run on 2026-12-26 on Windows, gate by gate and not as one `validate:all`
command.

| Gate                                   | Result                              |
| -------------------------------------- | ----------------------------------- |
| `npm audit`                            | 0 vulnerabilities                   |
| Types, ESLint, knip, stylelint, HTML   | No errors, no warnings              |
| `test:coverage`                        | 1,825 passed; 93.23 % lines         |
| `lint:md`                              | No issues                           |
| `build`                                | No code warnings; a timing notice   |
| `validate:w3c`                         | No errors                           |
| `validate:browser`                     | 28 of 28 scenarios, 0 problems      |

- **Data of older versions:** v0.54.5 and v0.75.0 were run in Chromium, and what
  they had stored was opened in v0.81.0. Settings, the high scores of the device,
  the Futuristic design and a Survival run came back the same. To that run a
  level, score, perks, ship parts and weapon mastery were added by hand first, in
  the shape the old version had stored. Accounts came from a stand-in for the
  server.
- **Santa Adventure (v0.81.0):** a whole run in Modern and Futuristic at
  1366 x 768 and 844 x 390, touch: invitation, Presents, lost lives, end and high
  scores, and the invitation in Croatian at 360 and 390 px. A stand-in took the
  place of the server; the server code has its own tests.
- **On GitHub:** one of two runs of v0.80.0 timed out at a reload of the
  sandbox. The gate waited for a quiet network; fixed in v0.80.1.
- **Known and not explained:** the browser once closed the page of the
  Futuristic style with an access violation. It never came back in later runs, and
  the owner agreed to close it as not reproducible (2026-12-26).
- **Bundle size:** the main script is 498 kB; with accounts it is 541 kB, so
  that build shows Vite's size notice. Since v0.76.6 it is 422 kB with accounts,
  and the notice is gone. Modern's objects and the staff tools are
  loaded on demand.
- **Visual review by the agent, at v0.68.0:** Futuristic HUD, dialogs and
  gameplay at 1280, 768, 390 and 320 px, with Modern and Retro checked for side
  effects. Touch play and the folded windows in all styles at 844 x 390, 667 x
  375, 390 x 844, 320 x 700 and 1024 x 768 in an emulated phone. No real device
  was used. The way into Survival as a guest and as a new player (v0.67.0) at
  1280, 844 x 390 and 320 px, in Retro, with a stand-in for the Worker. Every
  enemy, collectable and two bosses in Modern, old canvas against new pictures,
  at 1280 and 844 x 390 (v0.68.0).
- **Owner review:** the owner accepted the Futuristic campaign HUD and the
  Endless HUD, the controls and HUD on phones, and the Futuristic boss attacks
  with the light behind the bosses. On 2026-12-25 the
  owner approved the look of all three styles.

- **Ship settings in the sandbox (v0.76.8):** all five designs and Santa, each
  with its own picture, shield and threshold, through selecting, change of style,
  reload, export and import, in Chromium. Nothing was lost.
  `scripts/sandbox-round-trip.ts` repeats the part with an own picture in the
  browser gate.

- **Sandbox and staff tools (v0.77.0 to v0.80.1):** ship editor, showroom, saving
  a setup and player ranks, in the built site with a stand-in for the Worker, and
  the sandbox at 390 x 844 and 844 x 390. The live server and database were not
  used.

## 4. Assets

- 663 files; 616 are `active`, 14 unused. Totals are in
  `docs/assets/README.md`.
- 509 files have no recorded licence. The origin of 14 is unverified. An
  origin that the owner confirmed is not a licence.
- The Futuristic files in use are just under 15 MiB; the owner set the budget to
  15 MiB on 2026-12-24. The six hangar films are 5.38 MiB, with a budget of
  their own.

## 5. Decisions and files needed from the owner

The full list is in `docs/implementation-plan.md`, Phase 10. Those that hold up
the next steps:

1. **Licences:** the 509 files above, and the origin of 14 of them.

The rule that protects `main` on GitHub is on since 2026-12-26: changes come by
pull request with a green full validation, and the branch cannot be deleted or
rewritten.

## 6. Release readiness

State on 2026-12-26. The owner merged v0.81.0 that day, and it is live. No known
fault is open that would speak against it; the checks with a signed-in account
are left.

| Part                      | State                                         |
| ------------------------- | --------------------------------------------- |
| Live site                 | v0.81.0; pages, scripts and boards answer     |
| Gates                     | All green, here and on GitHub                 |
| Database                  | `0016` applied: one new table, two columns    |
| Data of players           | Older versions open without loss, Section 3   |
| `main`                    | Protected, green validation required          |

**Going back.** Returning to an older build is possible: the migration changes
and removes nothing that an older version reads.

**Accepted risks.**

- 545 files have no recorded licence (Section 5).
- Real Safari (Mac, iPhone, iPad) was not tested. Firefox 155 and WebKit 26.6,
  the engine of Safari, were tested on Windows with v0.82.1; the owner tested
  Android.
- Santa Adventure is open to everyone since v0.95.0. The server limits Presents
  and found lives by the time of play, but cannot see a lost life that is never
  reported, nor a program that keeps the pace of perfect play.
  On the live site a lost life stayed lost after the tab was closed and opened
  again (owner, 2026-12-26), and after midnight there were three (2026-12-27).
- The Futuristic pictures have 1 MiB of their budget left (v0.90.0).
- Landscape for the whole game was tried in Chromium at phone sizes only; the
  lock on a real Android phone and the request on an iPhone are to be seen.
- The site and the Worker do not go live at the same moment. In between, Santa
  Adventure can say that the server does not answer.

**After the deployment, for the owner:** sign in as a player and as an admin,
look at saved style and design, finish a run and find its score, change a
nickname on a test account, and play Santa Adventure as an admin.

### Checklist

- [x] A1 to A8 closed with their evidence.
- [x] Owner decisions recorded (`docs/implementation-plan.md`, Phase 10).
- [x] Every gate green on v0.81.0, locally and in CI.
- [x] Owner approves the visual review of all three styles (2026-12-25).
- [x] Owner merges (2026-12-26); the merge deploys.
- [x] After the deployment: public files and boards answer on the live site.
- [x] Every tier on a local copy of the server, with v0.82.1: guest, Pilot, Ace,
      moderator and admin in Chromium, Firefox and WebKit. Sign-up, sign-in,
      style, colour, score, save and load (Ace), and staff rights hold.
- [ ] Sign-in at every tier, saved style and design on the live site (owner).
