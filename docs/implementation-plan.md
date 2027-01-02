# Implementation Plan

The only list of open work, from v0.62.0 to the production release. Written on
2026-12-24. It replaces the completion checklist and the project handover.

- **How a style must look, and what may not change:**
  `docs/architecture/style-contract.md`.
- **Test results and release readiness:** `docs/tracking/completion-report.md`.
- **Game rules and numbers:** `docs/game-design-spec.md`.

What is open today stands in [section 11](#11-open-after-version-10).

## 1. Rules for this plan

1. Work through the phases in order. Finish and verify one phase before starting
   the next. Phase 10 belongs to the owner and runs beside the others.
2. A box is ticked only when the work is built, tested and, where something is
   visible, looked at in the running game. A merged pull request alone does not
   tick a box.
3. One branch and one pull request per coherent change. The owner merges and
   deploys.
4. If the specification is silent, the question goes to Phase 10. No rule or
   number is invented.
5. Update this file in the pull request that does the work. Test results and
   asset counts belong in the completion report and `docs/assets/README.md`.

| Phase | Subject                              | Old item  | State       |
| ----- | ------------------------------------ | --------- | ----------- |
| 0     | Survival missions and Futuristic HUD | A1        | Merged      |
| 1     | Modern and Retro HUD                 | A1, P2    | Done        |
| 2     | Futuristic effects and art           | A1, F-4/5 | Done        |
| 3     | Modern in SVG and CSS                | A1, M-1/5 | Done        |
| 4     | Sandbox parity, close A1             | A1        | Done        |
| 5     | Ship parts, weapons and loading      | A2 to A6  | Partly done |
| 6     | Visual review of the game            | A7, P2    | Done        |
| 7     | Loading and cache on the live site   | A8        | Done        |
| 8     | Saving and importing ship settings   | B         | Done        |
| 9     | Sandbox and staff tools              | P3        | Open        |
| 10    | Owner decisions and licences         | P5        | Open        |
| 11    | Release                              | P4        | Open        |

## 2. Phases

### Phase 0. Survival missions and Futuristic HUD (v0.62.0)

- [x] Five Survival missions with progress, target picture and notices.
- [x] Futuristic Survival HUD to the owner's drawing of 2026-12-24.
- [x] Every boss is rewarded when it falls, also in a group.
- [x] Owner merged the pull request on 2026-12-24.
- [x] Owner deploys the Worker and the game together, because the limits for
      plausible scores change. Seen live on 2026-12-24: v0.62.1.
- [x] Endless Mode is called Survival Mode in the game, the pages and the
      documents (v0.67.0). Files, saves and the API keep the id `endless`.
- [x] A player may skip the campaign and play Survival at once, without the
      bonus perk; finishing the campaign earns it (v0.67.0).
- [x] Survival needs an account: a guest is asked to register, and the Worker
      refuses the run (v0.67.0). Deploy the Worker and the game together.
- [x] The live site accepts a Survival score: the owner played a run and saw it
      saved (2026-12-24).
- [x] Owner looks at the new Survival HUD: accepted on 2026-12-24.

**Done when** the live site runs v0.62.0 and accepts a Survival score.

### Phase 1. Modern and Retro HUD (v0.63.0)

The owner wants the same HUD work as in Futuristic, for Campaign and Survival.

- [x] Modern: name tag with rank, mode icon, round gauges, star countdowns and
      mission row as clean SVG and CSS, in solid colours.
- [x] Retro: the same parts as pixel art on the canvas.
- [x] Keep the text for screen readers and the keyboard controls in the page.
- [x] Look at both at 1920, 1280, 768, 390 and 320 px and in phone landscape.
- [x] Show the owner pictures of both before the work is finished.
- [x] Name tag of the record holder before the best score, in every style.
- [x] Survival mission in the gauge row; the next big boss hides if it does not
      fit.
- [x] Phones and tablets: a run plays in landscape on the whole screen.
- [x] Admin accounts can always start every mode (v0.63.2).
- [x] The start screen has no close button (v0.63.2).
- [x] New layout of the main screen, Profile, Settings and Staff tools, as the
      owner marked it on the preview of 2026-12-24 (v0.64.0).
- [x] Phones (v0.65.0): touch buttons act with a second finger, the joystick
      stands under the thumb, the buttons show their charge, HUD text is at
      least 11 px, notices are slim and mute is in the pause dialog.
- [x] Phones (v0.65.0): game modes first on the start screen, folded campaign
      map and Profile, touch settings, vibration and install as an app.
- [x] The owner played on a real iPhone and Android phone: looks right
      (2026-12-24).
- [x] The installed app works on the owner's Android phone (2026-12-25). An iPad
      and an iPhone are skipped: the owner has none to test on.
- [x] The owner accepts the phone controls and the HUD on phones (2026-12-24).
- [x] The owner accepts both HUDs: Survival, and Campaign in Modern and Retro on
      a desktop (2026-12-24).
- [x] The Modern ship points where it flies (v0.69.1).

**Done when** the owner accepts both HUDs and no size scrolls sideways.

### Phase 2. Futuristic effects and art

The 13 boss effects are in the game since v0.66.0. The other 60 files that no
code loads are not needed; the reason for each is in the asset manifest.

- [x] Look at every unused effect sheet at full size, and record its order of
      frames, its speed and its use (`docs/assets/asset-usage-map.md`).
- [x] Boss beams, hazards and boss effects, with tests for start, hit and end.
- [x] Decide which remaining player and Santa effects replace drawn ones, and
      which files are not needed: none replaces a drawn one.
- [x] Rename `vfx_beam.webp.webp` in `ships/player/vfx/`, with its references.
- [x] Every image is an SVG or a WebP (v0.63.1).
- [x] Shield, Ion Pulse, beam start and hit: add art only where the output shows
      a gap. Looked at on 2026-12-24: there is none. The pulse has a start and a
      fade-out, and a beam throws sparks where it hits.
- [x] Check that enemies and collectables stand out from the dark background.
      They do; the bosses did not and have a soft light behind them now.
- [x] Set the right manifest status for the loaded background tiles, and check
      that their edges meet.
- [x] Draw the Futuristic files in use within the 15 MiB budget (14.97 MiB with
      the hangar of v0.73.0).
- [x] The owner accepts the boss attacks and the light behind the bosses
      (2026-12-24).

**Done when** every Futuristic file is in use, or listed as not needed with a
reason.

### Phase 3. Modern in SVG and CSS

The contract asks for SVG or CSS objects and HTML/CSS effects. Collectables,
enemies, bosses and wrecks are SVG pictures in the page since v0.68.0, shots and
beams since v0.69.0.

- [x] Measure how many moving SVG or CSS objects the game can show at 60 frames
      a second, before the renderer is changed (Intel UHD 630, 1280 x 720): up
      to 120 coloured SVG pictures moved by a transform (58 to 60), 200 at 51
      to 57. SVG elements in the page: 100 at 19 to 29. The game itself showed
      up to 34 objects at once in level 74.
- [x] Measure the change itself, old canvas against new layer, on the same
      computer under load from other programs: 34 objects, 45 and 54 against 53
      and 60 frames a second; 60 objects, 27 and 60 against 50 and 55. The page
      needs up to twice the processor time at 60 objects, so measure again
      before more moves into the page.
- [x] Four Modern ships to choose from in the hangar, each one SVG picture of
      panels, engine, weapons and ion core with ten steps (v0.70.0). The owner
      chose the look (2026-12-24). In turns on a 1920 px screen, old and new
      ship both run at 60 frames a second.
- [x] Deploy the Worker with migration `0013_modern_ship_design.sql`, so that
      accounts keep the chosen Modern ship (deployed by the workflow after the
      merge of v0.70.0, 2026-12-24).
- [x] Shield ring, brake jets, exhaust sparks and Star Power as solid shapes in
      the page (v0.71.0).
- [x] Enemies and bosses (v0.68.0).
- [x] Collectables (v0.68.0) and their glow (v0.72.0).
- [x] Projectiles and beams (v0.69.0). With 34 objects, half of them shots, and
      four beams, old canvas and new layer both run at 60 frames a second on
      the same computer when it is idle; the page needs 7.8 to 11.6 ms against
      11.2 to 14.6 ms a frame. Played fights peak at 35 objects, shots included.
- [x] The background shows its pictures whole, without a line across the arena
      (v0.69.2, asked for by the owner). On a 1920 px screen the graphics card
      needs 15 to 21 ms a frame instead of 30 to 36 ms, measured in turns.
- [x] The owner accepts the player's beam in Modern: enemy shots inside it are a
      little less bright than before (2026-12-25).
- [x] Explosions, sprays of splinters and shock rings as solid shapes in the page
      (v0.71.0). On a 1920 px screen, old and new run at 60 frames a second, in
      turns; with seven kills a second during Star Power, 60 against 50 to 57.
- [x] The owner accepts the new explosions and lights of the ship (2026-12-25).
- [x] The glow of collectables and the light of a black hole as solid shapes in
      the page (v0.72.0). With 23 collectables and a black hole on a 1920 px
      screen, old and new run at 60 frames a second, in turns.
- [x] Boss wrecks without the raster picture that `modern-effects-layer.ts`
      made with `toDataURL()` (v0.68.0).
- [x] Achievement badges as medals in solid colours (v0.72.0).
- [x] The owner accepts the new glows, the black hole and the medals
      (2026-12-25).
- [x] A test that no Modern image outside the approved background is loaded
      (`tests/dom/modern-object-layer.test.ts`).
- [x] Keep the purple wave and the boss glow exactly as they are: their drawing
      code is unchanged since the approval of 2026-12-22 (checked 2026-12-25).

**Done when** Modern meets the contract, or the owner accepts a listed
deviation.

### Phase 4. Sandbox parity, close A1

- [x] Sandbox HUD for Retro (canvas), Modern (SVG and CSS) and Futuristic
      (prepared images): the HUD of the game itself, in a frame (v0.76.0).
- [x] Game and sandbox compared, state by state, in all three styles: start and
      progress, movement and thrust, shield, weapons, damage and effects, style
      change, loading and fallback (`docs/tracking/completion-report.md`,
      Section 2).
- [x] Every difference fixed with a test. The sandbox draws with the modules of
      the game (v0.76.0).

**Done when** the comparison has no empty cell. Item A1 is then closed.

### Phase 5. Ship parts, weapons and loading

Automated tests exist for most of this; the look on screen is not checked.

- [x] Closed as not reproducible (owner, 2026-12-26), cause not found: the
      browser sometimes stopped the page in the Futuristic style (access
      violation in the page process, Chrome 159 and Chromium 153, one computer).
      Seen a few times on 2026-12-25, then not in 298 loads of v0.76.0 and 48 of
      v0.75.0, up to ten games at once, so the trigger and the versions are not
      known. Opened again when it is seen or a crash report is there.
- [x] Autopilot (F9): players do not get it (owner, 2026-12-25). It works on the
      development server only; the website is built without it (v0.76.2).
- [x] A thin line above the Thunder ship: a strip of the next row of its sheet.
      All six sheets were cut at even steps; they are now cut at their gaps, and
      each ship sits in the middle of its shield (owner, 2026-12-25; v0.76.3).
- [x] **A2, visibility and colour:** six ship parts in three styles, shown and
      hidden, with hull colour, decal colour and engine glow.
- [x] **A3, loading:** permanent failure, end of the retries, change of design
      while loading, and recovery, in the game and the sandbox.
- [x] **A4, weapon placement:** every mount, angle, size and offset against the
      drawn art, for all styles and Futuristic designs.
- [x] **A5, beam origin:** every rank and style, seen on screen.
- [x] **A6, rank 10 sweep:** seen in the game at several sizes and with reduced
      motion.
- [x] Changing style or design leaves hitboxes, balance and score limits alone.

**Done when** A2 to A6 each have a filled table of what was looked at. The tables
are in `docs/tracking/completion-report.md`, Section 2 (v0.76.4); only the crash
is still open here.

### Phase 6. Visual review of the game

- [x] All three styles in the live game: ranks, shields, thrust, weapons, damage,
      effects, loading and style change.
- [x] All Futuristic designs: Comet, Hunter, Shadow, Striker, Thunder and Santa.
- [x] Desktop, tablet, phone and 320 px, with console and network checked.
- [x] For each case: size, style, state, expected, seen and decision.
- [x] Retro pixel scaling and the Exo 2 fallback font.
- [x] Owner approves the look of the three styles (2026-12-25).

**Done when** the owner has approved all three styles.

### Phase 7. Loading and cache on the live site

- [x] Public files identical to the build, and headers checked, on 2026-12-23.
- [x] First load against repeat load, measured.
- [x] Futuristic art loaded before it is needed (v0.76.6): the old style stays on
      show until the new one is complete, with the ship of the player.
- [x] Recovery after a failed request.
- [x] The main script of a build with accounts under 500 kB: `zod` is a file of
      its own, and the main script fell from 536 kB to 422 kB.
- [x] Sounds, which carry a hash in their name, are cached as long as the
      pictures (`deploy/htaccess`).
- [x] Web host fetches new builds by itself: seen for the builds of v0.76.4 and
      v0.76.5.
- [x] A sound on the live site is kept for a year: seen on 2026-12-25 for a fresh
      request. Copies Cloudflare took before run out after four hours.

**Done when** the results are in the completion report. Item A8 is then closed.

### Phase 8. Saving and importing ship settings

- [x] Hull and shield direction and uneven mount tables survive saving and
      importing.
- [x] Every other appearance field, with old and unknown fields.
- [x] Image assignments and mapper settings of each design.
- [x] Own images after an import: the file holds names, not pictures, so the
      sandbox must ask for them again and reconnect them.
- [x] All five designs and Santa through selecting, saving, importing and style
      change.
- [x] `docs/architecture/ship-workbench.md` checked against the code.

**Done when** nothing is lost on any way out and back in.

### Phase 9. Sandbox and staff tools

- [x] Three export buttons in one row, with Import and Reset below.
- [x] Bot controls: hull, shield, projectile, beam and Ion Pulse values change
      the real result, including an empty and a switched-off shield (v0.76.11).
- [x] Ship editor: move single modules and change their order, without moving
      the points where shots start (v0.77.0).
- [x] Boss showroom: every boss, phase and attack in three styles (v0.78.0).
- [x] Enemy showroom: every enemy, its movement and attack in three styles
      (v0.78.0).
- [x] Sandbox button for signed-in staff, in a new tab (v0.79.0). The sandbox is
      part of the website, with a build of its own (`vite.tools.config.ts`).
- [x] Saving a configuration for the game: checked on the server, admins only,
      with a log and a way back (v0.80.0).
- [x] Links to documents and files open in a new tab, safely (v0.76.11).
- [x] Layout on desktop and phone, and long tasks in the console (v0.80.1).
- [x] Moderators and admins set the rank of a player in Staff tools (v0.80.0;
      owner, 2026-12-26): Automatic, Pilot, Ace, Elite Ace or Veteran. Decided
      by the owner: a rank set by hand also unlocks what an earned one does, and
      Automatic brings the earned rank back.

**Done when** each tool uses the game's own data and drawing code.

### Phase 10. Owner decisions and licences

Runs beside the other phases. Nothing here is decided by an agent.

Licences and origin:

- [x] Origin of the 25 sounds (75 files): made with ChatGPT on the account of the
      owner, without other recordings (2026-12-26). No licence text is recorded.
- [x] Licence and credit of the 32 badge icons: by Delapouite, CC BY 3.0, the same
      as the originals, and credited in the game (v0.80.2).
- [x] Origin of the images of 2026-12-23 to 25, enemy beams and hangar included:
      generated with Gemini (Nano Banana 3) from the prompts of the owner
      (2026-12-26). No licence text is recorded.
- [x] The 14 game mode icons of Modern stay (owner, 2026-12-26). Their origin is
      still unknown: each names an Iconify icon but is a different drawing.
      Replaced on 2026-12-28 by Iconify icons the owner chose, redrawn for
      Futuristic and Retro (v0.98.0).
- [x] Shots and beams of the teal and silver enemies in Futuristic stay as they
      are, although both are light blue (owner, 2026-12-26).
- [x] Unused files deleted at the request of the owner: 96 of 745. The five
      pictures of the present and the nickname token are back (v0.76.11).
- [x] Duplicate files stay: they do no harm (owner, 2026-12-26).

Look:

- [x] Modern ion ring, boss transition ring and boss wrecks in SVG: accepted
      (owner, 2026-12-26).
- [x] The Futuristic beam weapon stays below the hull (owner, 2026-12-26).
- [x] The Retro background stays as it is (owner, 2026-12-26).
- [x] Mount marks A to F approved; `Futuristic3D.jpg` is not needed (owner,
      2026-12-26).
- [x] Icon buttons and dialog windows of v0.58.0 and v0.59.0: accepted (owner,
      2026-12-26).
- [x] New hangar for Futuristic, "Pimp your Ride": turning ships, a button for
      each part, one place to save (design approved 2026-12-25, v0.73.0).
- [x] Slim right box and a small bubble beside the ship, asked for by the owner
      (v0.73.1).
- [x] The owner accepts the built Futuristic hangar (2026-12-25).
- [x] Hangars of Modern and Retro after the same design, and the four ships of
      Modern as pixel art in Retro (design approved 2026-12-25, v0.74.0).
- [x] The owner accepts the hangars of Modern and Retro and the Retro ships
      (2026-12-25).
- [x] The hangars on a real phone: the owner found no fault (2026-12-25).
- [x] The player's ship and the enemies are 50 % bigger in every style, and the
      Futuristic background is shown at 44 % instead of 12 %, asked for by the
      owner from pictures of an Android phone (v0.75.0).
- [x] The owner accepts the bigger ships and the brighter background, from
      pictures (2026-12-25).
- [x] The bigger ships and the brighter background on a real phone: no fault found
      (2026-12-25).
- [x] New shapes of the enemies and bosses in Modern, and the same as pixel art
      in Retro, chosen and approved by the owner (2026-12-26, v0.84.0).
- [x] Origin of the six hangar films and their stills: made in Canva from images
      generated with Gemini, from the prompts of the owner (2026-12-26).
- [x] The statement of 2026-12-26 covers all images the owner supplied, the ship
      sheets included.

Game rules:

- [x] Two wing beams on one target: both do damage, as today (owner,
      2026-12-26).
- [x] Balance of the two- and three-shot volleys in Survival: as today (owner,
      2026-12-26).
- [x] Mastery goals (D-07): the numbers of today go into the release; they change
      when real play times are there (owner, 2026-12-26).
- [x] The present and the nickname token are items (owner, 2026-12-26). Their
      rules are in `docs/events/santa-season-2026.md`; built with Santa
      Adventure, in all three styles (v0.81.0).
- [x] The 24 sounds that are only synthesised stay so (owner, 2026-12-26).
- [x] Santa season: built for 2026/27, for testing (owner, 2026-12-26).
- [x] Santa season: its open rules are decided (owner, 2026-12-26) and built
      (v0.81.0), see `docs/events/santa-season-2026.md`.
- [x] No nickname change without a token; every registered player without one gets
      one each 30 days (owner, 2026-12-26, v0.81.0).
- [x] Santa Adventure is open to every player with an account (owner, 2026-12-27,
      v0.95.0). The server limits Presents and found lives by the time of play.

Repository and hosting:

- [x] `main` is protected on GitHub since 2026-12-26: pull request and a green
      full validation required, no deletion, no rewriting of its history.
- [x] The `SITE_URL` variable for the build is set (seen on 2026-12-26).

**Done when** each line has an answer, recorded in the document it affects.

### Phase 11. Release

- [x] Phases 1 to 9 closed, and Phase 10 answered. Santa Adventure opens to
      every player when the owner says so; the release does not wait for it.
- [x] Every gate of `validate:all` green on v0.81.0, here and on GitHub.
- [x] Saved looks, profiles and progress still work after the changes: data of
      v0.54.5 and v0.75.0 opened in v0.81.0 (2026-12-26).
- [x] Release report: `docs/tracking/completion-report.md`, Section 6.
- [x] Owner approves, merges and deploys (v0.81.0, 2026-12-26).
- [x] On the live site: files and boards.
- [x] On a local copy of the server: every tier in Chromium, Firefox and WebKit
      (v0.82.1).
- [x] Hitches at the start of a level in Futuristic, seen by the owner in Santa
      Adventure: fixed (v0.89.2).
- [x] On the live site: signing in and out, on the phone and the laptop (owner,
      2026-12-26).
- [x] On the live site, by the owner: sign-in, saved style and design (owner,
      2026-12-26). Every tier was tried on a local copy (v0.82.1).

**Done when** the live check has passed.

## 3. After the handover

Asked for by the owner on 2026-12-25. Show a design for approval before building.
The mockups of the owner show the start screen as the cockpit of a ship: the
campaign map on the left screen, the pilot on the right screen and the buttons on
the console. Windows open in a green holoscreen in the middle, and large ones are
split into groups to page through. A clickable preview was shown on 2026-12-25.

Decided by the owner on 2026-12-25: all three styles have the same layout, each
in its own look. Every window opens from the start screen, the hangar too, and no
window opens another one.

Asked for by the owner on 2026-12-26; the owner approved the preview that day:

- **Start window:** open in the holoscreen when the page loads, and it can be
  closed. Tab 1 has "Ready, pilot?", the text, the pilot name and assist mode;
  tab 2 the campaign map. The right screen lights up yellow for tab 1, the
  left one blue for tab 2. The title greets with rank and nickname, "Ready,
  Rookie Pero?", once a player is signed in or has typed a nickname; without one
  it stays "Ready, pilot?".
- **Game modes** (middle, top): Campaign and Survival. Home Team, Team, LemNet,
  LemNet Home Team and LemNet Team are shown but switched off; they come after
  version 1.0. Above each is a switch for show, on for the first two.
- **Pilot** (middle, bottom): Profile, Hangar, High scores, starting on the left
  below Campaign. Switches and lamps for show fill the rest of the row until new
  buttons take their place. **Account** (left, top): Sign up and Sign in, or
  Sign out. **Service** (left, bottom): Mute music, Mute all.
- **Help** (right, top), in one row: How to play, Full manual, Game
  specifications; the last two open in a tab of their own. **Settings** (right,
  bottom): Settings, and Staff tools for moderators and admins.
- **Continue and load:** no buttons of their own. Campaign and Survival ask in
  the `info-confirmation-popup.webp` window: continue the current run (chosen
  beforehand), load a saved game if there is one, or restart. Buttons: Continue
  and Cancel. With more than one saved game, "load" and Continue open a second
  window with a list, the latest chosen beforehand. Continue closes both and
  loads it; Cancel goes back to the first window.
- **Buttons sit in the painted panels** of the console and follow their tilt, on
  every screen size. On phones the console picture is stretched for that (width
  0.83, height 0.64 at 844 x 390), so that buttons keep 44 px, 40 px on the
  smallest phone.
- **Pictures:** new console buttons, game mode icons in the gold of the mission
  icons, and badges and buttons in the windows that suit the holoscreen.

Gaps found on 2026-12-26 by comparing the design with every window of the game
and with its code. Decided by the owner the same day:

- **Retro and Modern looks.** Only Futuristic has a design. Both looks are
  designed and approved before anything is built.
- **Saves and tokens.** Every load costs one Load Token and every save one Save
  Token; at most five of each are kept, and at most five saves per player. So
  far as today. New: a save takes a free place without asking. With five saves,
  the player sees the list and picks the one to overwrite, the oldest chosen
  beforehand. The popup shows the cost and the tokens left; without a token the
  choice is off, with the reason. Continuing the current run stays free.
- **Restart** shows what will be lost as soon as it is chosen.
- **On phones** the popup always opens, with the name of the mode and assist
  mode in it.
- **Pictures of the cockpit** have a budget of their own of 2 MiB. The owner
  supplied the clean picture, 1344 x 756.
- **Landscape by default**, with a setting to stay upright. The setting warns
  that the game is not pleasant to play upright and advises against it.

Decided by the owner on 2026-12-26, in answer to the proposals below: yes to the
record holder on the right screen, the lamps, the closed start window after a
run, windows of a run in the holoscreen and steps of the account as pages. The
choice of style stays in the Profile, so that guests have a reason to register.
On a sideways phone the account windows show only the field being typed in, with
its button, above the keyboard. The last two groups of windows get a design to
approve first.

Had no place in the design:

- **Best score and record holder**, now in the top bar: on the right screen.
- **Choice of style** is in the Profile, which guests do not have. It stays
  there.
- **Terms and Privacy Notice** and the credits: at the end of How to play
  (v0.82.0), later its last page.
- **Windows during a run** (pause, save, warp, perk, game over, the end): the
  same holoscreen over the play field. Pause opens Settings and Save, so "no
  window opens another" holds for the start screen only.
- **Steps of the account windows** (forgotten password, links from mails, second
  sign-in step, taking over progress, deleting the account): pages inside the
  window that is open. A link from a mail opens its page at once.
- **Survival for guests** needs an account, and players without the finished
  campaign are asked about the bonus perk: amber lamp, and the question as a
  step of the popup.
- **No connection, or the server is down:** a warning lamp with a text, so that
  a player knows why sign-in or scores do not work.
- **Mute music** is a setting of its own (v0.82.0).
- **The way back:** "Quit to title" and the end of a run lead to the cockpit,
  with the start window closed after the first time.

Quality:

- **First picture on screen:** the cockpit must not delay the page. Buttons and
  text are real page elements over it and work before it has loaded.
- **Croatian labels** are longer; try them on the smallest phone.
- **Large text** (200 %) and narrow windows: the console becomes a plain list of
  buttons with names.
- **Keyboard and screen reader:** order of the buttons, Escape closes, focus
  goes back to the button; later modes are announced as not available.
- **Effects** follow the setting "reduced motion" of the game.
- **Tests:** the browser checks click the buttons of today's start window. They
  move to the new screen in the same change.

Order of building, one pull request each:

- [x] Designs of the Retro and Modern cockpit, approved by the owner on
  2026-12-26.
- [x] Six decisions above, and the clean cockpit picture (2026-12-26).
- [x] A start screen of its own instead of a window over the play field; the
  play field appears when a run starts (v0.82.0). With it came the popup for
  continue, load and restart, saving without a question while a place is free,
  "Mute music", the link to the Terms in How to play, and the plain list for
  small windows and large text.
- [x] Faults that Firefox and WebKit showed, and the start window on the lowest
      phones (v0.82.1).
- [x] A larger play field: gauges beside it in wide windows, above it in squarer
      ones (owner, 2026-12-26; v0.83.0).
- [x] Record holder on the right screen, amber lamp for guests on Survival, red
      lamp without a connection, the start window closed after a run, and the 26
      unused button pictures deleted (owner, 2026-12-26; v0.89.0).
- [x] Landscape for the entire game on phones and tablets, windows too. This
      replaces upright windows. Safari on iPhone cannot lock, so it gets the
      request to turn the phone (v0.90.0). To be tried on a real phone.
- [x] The two heaviest pictures of the HUD, the fills of hull and laser, from
      357 to 68 KiB (owner, 2026-12-26; v0.90.0).
- [x] Windows more compact, with the windows of a run in the holoscreen and the
      steps of the account as pages; design approved by the owner on 2026-12-26
      (v0.85.0).
- [x] The logo in three looks (section 3.1, v0.86.0).
- [x] Pilot portraits that follow the style (section 3.2, v0.92.0).
- [x] "How to play" shows the picture of each item in the style that is on show
      (v0.85.0).
- [x] Settings show only what the device can use: no touch controls and no
      "Fullscreen and landscape during play" with only a mouse, no key bindings
      and no single-key shortcuts with only a touch screen. A device with both
      shows both, and hiding a setting never changes it. The owner checks it on
      a desktop, an Android phone and a laptop with a touch screen. Built in
      v0.85.0; checked by the owner on 2026-12-26.

### 3.1 Logo in three looks

The owner supplied the Futuristic logo on 2026-12-26 in two shapes: square
(words over the ship, 640 x 644) and wide (words beside it, 960 x 456). Asked
for with it: a flat vector logo for Modern and one drawn on a canvas for Retro.

- **Futuristic:** both pictures as WebP in
  `assets/images/styles/futuristic/logo/`, after cleaning: the soft black shadow
  round the logo has torn, blocky edges that show on a light page. They count
  toward the 15 MiB of the style.
- **Modern:** two SVG files in `assets/images/styles/modern/logo/`, solid
  colours only, letters as outlines so that no font is needed.
- **Retro:** a pixel painter in `js/modules/render/`, drawn from rows of letters
  like the other Retro pictures, enlarged in whole steps.
- **One module** gives the logo of the style on show in the shape asked for, and
  changes with the style. The name of the game stays real text for screen
  readers, search engines and pages without scripts.
- **Places** (approved by the owner on 2026-12-26 from pictures): no logo while
  a green window is open. With it closed, the square logo floats in the front
  window, all of it inside the frame, and the wide one is on the name plate,
  its words enlarged and the ship above and below the edge. No logo in the
  plain list on upright phones. The top bar during a run stays as it is.
- **Icons** (owner, 2026-12-26): the round Futuristic logo in the browser tab,
  the square one as app icon and share picture.
- **Tests:** each style shows its own logo in both shapes, the Modern files have
  no gradient, the name stays readable without pictures, and no console button
  moves.

Steps:

- [x] Drafts of the Modern and Retro logos, and all three on the start screen,
      approved by the owner (2026-12-26).
- [x] Built into the start screen of all three styles (v0.86.0).
- [x] Tab icon and app icons from the logo (v0.87.0).

### 3.2 Pilot portraits that follow the style

Asked for by the owner on 2026-12-26 with a written prompt. One pilot (role,
headgear, colours, place) and one seed are drawn by lot and saved. The picture
is made by Workers AI (`flux-1-schnell`) only for the style on show; another
style gets its picture the first time the player changes to it, without costing
a new pilot. One new pilot a day, counted in UTC
(three until v0.92.1). A failed picture gives the
try back.

The prompt describes a React project with a token sign-in and new folders. This
game has neither, so the same behaviour is built on what is here:

- **Names of the styles:** `retro`, `modern` and `futuristic` from
  `shared/visual-styles.ts` stand for `8bit`, `2d` and `3d`.
- **Sign-in:** the session cookie and the checks of the present Worker, instead
  of a second sign-in with JWT and a new secret.
- **Server:** routes under `/me/avatar` in `server/leaderboard/src/routes/`,
  with schemas and limits in `shared/accounts-contract.ts`. The player can never
  send words for the picture.
- **Database:** migration `0017_pilot_portraits.sql` adds three tables. The
  pilot is kept as its drawn words, so a longer list never changes it;
  `avatar_seed` stays for the creature. Only additions; nothing is removed.
- **Files:** in an R2 bucket, handed out by the Worker on the address of the
  game. The security rule for pictures (`img-src 'self'`) stays as it is, and
  each version has its own address, so an old picture is never shown.
- **WebP:** the model returns JPEG. The Images binding of Cloudflare turns it
  into a small WebP; naming a JPEG `.webp` would be wrong. Retro is reduced to
  32 x 32 pixels there, so that its pixels are true ones.
- **Window:** the page Pilot of the Profile, in the green holoscreen, with "New
  pilot (2 of 3 left today)". Plain TypeScript and CSS, no new library.
- **Until a picture is there,** and for guests, without a connection or when the
  daily free amount is used up, the present 8 x 8 creature is shown.
- **Rights:** a style that the player has not unlocked gets no picture.
- **Traits by lot** (asked for by the owner on 2026-12-26): the words of the
  picture come from lists of traits. The seed draws one from each list, so the
  same pilot comes back in every style. The lists are game content in
  `data/`, checked by a schema; a new trait is one more word there.
  - Race: human, alien, cyborg, robot.
  - Hair, length: bald, shaved, short, buzz cut, military, long, braided, goth,
    punk.
  - Hair, colour: blond, brunette, dark, black, white, silver, purple, pink,
    green, blue, colourful.
  - Face: clean-shaven, mustache, goatee, designer beard, beard, long beard,
    sideburns, small scar, big scar, horns, tentacles, elephant trunk, eye
    patch, cigarette, Cuban cigar, sunglasses, glasses, futuristic visor.
  - Headgear: none, pilot helmet with the visor up, pilot helmet with the visor
    down, force field helmet, beret, French cap, military cap, kamikaze band,
    astronaut suit, weird alien headset, silly alien hat.
  - Skin: white, black, yellow, red, green, blue, pink, grey.
  - Added on the owner's word to expand the lists (2026-12-26):
    - Presents as: woman, man, androgynous.
    - Age: young, middle-aged, veteran, very old.
    - Build: slim, athletic, stocky, huge.
    - Expression: confident grin, calm, stern, tired, laughing, suspicious,
      raised eyebrow, battle cry.
    - Kind of alien: reptile, insect, octopus, feline, plant, crystal, jelly,
      big-eyed grey.
    - Kind of robot: polished chrome, rusty junk, retro tin toy, sleek white
      android, heavy war machine.
    - Cyborg part: glowing eye, metal jaw, half a metal face, cables at the
      neck.
    - Suit: flight suit, leather jacket with a fur collar, armoured suit,
      smuggler coat, dress uniform, patched mechanic overalls.
    - Suit colour: orange, white, navy, black, crimson, olive, teal, gold.
    - Detail: squadron patch, medals, dog tags, scarf, headphones, oxygen hose,
      small robot on the shoulder, alien pet on the shoulder.
    - Place: cockpit, hangar, nebula through a window, asteroid field, neon
      space bar, planet with rings.
    - Light: cool blue, warm orange, purple and teal neon, red alarm, starlight.
- **Traits that fit together:** a drawn trait that cannot be seen or makes no
  sense is left out, so the model gets no words that contradict each other. No
  hair colour without hair, no beard or skin colour on a robot, nothing of the
  face behind a closed visor, one thing over the eyes at a time. At most one
  special thing of the face and one detail, so that the picture stays clear at
  the size of a badge. Horns,
  tentacles, a trunk and skin in red, green, blue or grey are for aliens;
  humans get natural skin tones.
- **Same pilot, not the same face:** the model has no memory of a face. Role,
  headgear and colours stay the same in the three styles; the features differ.
- **Amount:** 10,000 neurons a day are free, for all uses of the account
  together. A picture takes about 173 (measured on 2026-12-27: 1,560 for nine),
  so 57 pictures a day, or one pilot in all styles for 19 players.
- **Safety:** one picture at a time for each player, a limit per day for the
  whole game, and pictures deleted with the account and part of "Download my
  data".
- **Texts:** the Privacy Notice names Workers AI and the stored pictures; the
  manual explains the button. English and Croatian.

Steps:

- [x] Owner: agree to the changes above, and to a daily limit for the whole
  game. Decided on 2026-12-26: never more than the 10,000 free neurons a day.
  The server takes the cost off the day's rest before it asks for a picture
  and does not ask when too little is left. It counts 173 neurons a picture
  (57 a day), the measured cost; pictures are kept at 512 x 512.
- [x] Owner: every pilot is fine that is a space pilot and follows the three
  styles (2026-12-26). The samples were made outside the game.
- [x] Contract, migration, Worker routes and tests with a stand-in for the
  model (v0.92.0).
- [x] Profile page, texts, manuals, Privacy Notice and tests (v0.92.0).
- [x] Owner: create the bucket before the merge, which deploys the Worker
  (`docs/accounts-setup.md`, section 6).
- [x] First real portraits in the three styles on the live site, the same pilot
  in each, and the neurons measured (owner, 2026-12-27).
- [x] One new pilot a day for each player instead of three (owner, 2026-12-27).
- [x] A new pilot costs a pilot change token (section 3.6, v0.94.0).

### 3.3 Films at the start, the bosses and the end

The owner made 18 films in Canva, each 5.2 seconds: a main intro, three for each
of the five bosses (intro, defeat intro, defeat), game over and victory. Answers
of the owner on 2026-12-26:

- **Styles:** the films play in Futuristic. Modern and Retro show animations
  drawn on a canvas that follow the films.
- **Defeat intro** starts when a boss falls under 5 % health, **defeat** when it
  dies.
- **Sound:** taken out of the films. They are made smaller like the films of the
  hangar.
- **Every time,** unless "Cut scenes" is switched off in Settings (new option).

Converted on 2026-12-26: 1280 x 720, 24 frames a second, no sound, 7.6 MiB for
all 18 against 40.9 MiB. Built in v0.88.0.

How it is built:

- The run stands still while a scene plays, so the simulation and the fairness
  rules stay as they are. Any key, click or tap ends the scene.
- A film is loaded when it is needed soon, never at the start of the page. When
  it is not ready in time, or with Reduce motion or "Cut scenes" off, the short
  scene of today shows instead.
- The films have a budget of their own beside the 15 MiB of the style.

Steps:

- [x] Drawn scenes for Modern and Retro: samples of one boss (intro, defeat
      intro, defeat), approved by the owner on 2026-12-26 before the other 15 were
      drawn.
- [x] The scene player, the setting in English and Croatian, and the films in
      Futuristic.
- [x] All drawn scenes, the asset inventory with the origin of the films, the
      design documents, manuals, tests and changelog.

### 3.4 The film before the start screen

One film for everybody (owner, 2026-12-26): the battle picture of the owner comes
alive in Futuristic, the logo drops in at 2.5 s, and a ring of light turns
picture and logo into Modern at 4 s and into Retro at 5.9 s.

- [x] The film: 8 seconds, 1280 x 720, no sound, 1.11 MiB.
- [x] After the owner's try on the phone and the desktop (2026-12-27, v0.92.1):
  a phone is asked to turn before the film; the film plays once until the game is
  closed; the game's own Reduce motion decides once settings are saved, because
  the desktop has the animations of Windows off. To be seen again there.
- [x] It plays when the game is opened. Any key, click, tap or gamepad
      button ends it; "Cut scenes" off and Reduce motion leave it out.
- [x] Tests, a check in the browser gate, manuals, specification and inventory.
- [x] Origin of the picture for the asset register: made with Gemini (owner,
      2026-12-27).

### 3.5 The language before a player chooses one

Asked for by the owner on 2026-12-27. The first of these that applies:

1. The language set in the game on this device.
2. The language kept with the account, once the player is signed in.
3. Croatian when the time zone of the device is Zagreb, Belgrade, Sarajevo or
   Podgorica. Nothing about the place is sent or stored.
4. Croatian when the browser is set to Croatian, anywhere.
5. English.

- [x] Built with tests, the manuals and the Privacy Notice (v0.93.0). Signing out
  keeps the language on show.

### 3.6 Pilot change token, coins and the Footlocker

Decisions of the owner on 2026-12-27, built together after section 3.5:

- **Price:** a new pilot costs one token, at most one new pilot a day. The same
  pilot in another style stays free. A failed picture gives the token back.
- **Start:** one token for every new account, and one for every account that
  exists when this goes live, with a pilot or without.
- **Finding one:** rarity 9, in every mode. A player keeps at most one, and none
  appears while they have it. It is not ready when a run starts, so the first
  takes about ten minutes of play.
- **Look (approved):** a helmet with two arrows in violet (`#8b7cff`); in Retro
  the helmet alone, because 16 pixels are too few for the arrows.
- **Futuristic tokens become coins (approved):** save, load, nickname and pilot
  token get a round metal coin with a ring of light around the same symbols.
- **Footlocker ("Pilotski sanduk"):** a page of the Profile with every token, its
  picture in the style on show, how many the player has of how many, what it is
  for and how to get one.

Steps:

- [x] Owner: approve a preview of the Footlocker in the three styles (2026-12-27).
- [x] Token, its rules on the Worker, and the grant to the present accounts
  (v0.94.0). In Santa Adventure its ten minutes start again with every visit.
- [x] The four coins in play, in "How to play" and in the Footlocker, with their
  origin in the asset documents (v0.94.0).
- [x] The manuals get one section on all tokens with pictures in the three
  styles; "Your pilot", Santa Adventure and Survival, the specification and the
  Privacy Notice follow (v0.94.0).
- [x] A press on the profile picture shows it on the whole green screen (owner,
  2026-12-27; v0.94.0).
- [x] Boss warnings no longer slow the game down, and nothing is left to scroll
      during play (v0.95.2).
- [x] The starfield of all three styles is drawn on one canvas, with the same
      look: its blended layers halved the frame rate in large windows (v0.95.3).
- [x] Sandbox as an entry of its own in the menu of Staff tools (owner,
      2026-12-27; v0.96.0).
- [x] Tokens as gifts from Staff tools: admins only, all four kinds, one at a
      time (owner, 2026-12-27; v0.96.0). Each gift goes into the staff log and
      never exceeds what a player may hold. Since v0.99.0 also to the admin's own
      account (owner, 2026-12-28); other admins still get none.
- [x] After a blow that takes a boss from above 5 % to 0, the last stand and the
      fall play one after the other (owner, 2026-12-27; v0.96.0).

## 4. Not planned

- Four of the five later game modes (Home Team, Team, LemNet Home Team, LemNet
  Team) before version 1.0. The start screen shows them switched off. LemNet
  itself moved before 1.0 on 2026-12-29 (section 10).
- More raster art for Modern. The contract forbids it, and the briefs M-1 to M-5
  are withdrawn.

## 5. Before version 1.0

Two pieces of work asked for by the owner on 2026-12-27: all sound made by the
game itself with a music display in the cockpit (5.1), and Survival levels that
follow the skill of the player (5.2). The prompts were written for a React
project. What they ask for stays; how it is built follows this game:

| The prompts say                      | Here                                 |
| ------------------------------------ | ------------------------------------ |
| React components and hooks           | TypeScript modules without React     |
| `src/audio/`, `src/difficulty/`      | `js/modules/audio/`, `difficulty/`   |
| Styles `8bit`, `2d`, `3d`            | Retro, Modern, Futuristic            |
| Numbers in TypeScript files          | `data/*.json`, checked by zod        |
| `localStorage` keys of their own     | `persistence/storage-keys.ts`        |
| `schema.sql`, with MySQL in comments | A D1 migration; there is no MySQL    |
| `/api/staff/...`, a secret header    | `/admin/...`, second sign-in step    |
| Texts in English                     | English and Croatian                 |

### 5.1 Sound engine and cockpit music display

**What the game has (audit of v0.96.0).** One engine
(`js/modules/audio/synth-audio.ts`), one map from events to sounds
(`audio-director.ts`), and music that is already computed while playing
(`data/music.json`): one motif, nine variants, one for each boss with a sound of
its own and more layers in each phase. Starting on the first press, the volume
sliders, and mute exist.

**What is missing or different:**

| Asked for                       | Today                                    |
| ------------------------------- | ---------------------------------------- |
| No sound files                  | 25 recordings: 75 files, 3.5 MB          |
| 8-bit effects                   | In Retro only                            |
| Music 20 %, effects 50 %        | 50 % and 70 %                            |
| Slow theme at 5 % in the pause  | Silence                                  |
| Main theme 115 BPM              | The level theme, 120 BPM                 |
| Enemy theme 135 BPM             | 120 (Campaign) and 126 (Survival)        |
| Bosses at 150 to 160 BPM        | 128 to 154                               |
| A sound for each boss attack    | 16 attacks share 6 sounds                |
| Explosions in three sizes       | One for enemies, one each for boss, ship |
| Hum while the shield is on      | None                                     |
| Front and rear engine sounds    | One engine loop                          |
| Alarm for a damaged hull        | None                                     |
| Sound on hover, tabs, hangar    | Not for all; list them in step 1         |
| Tap for a music display         | None                                     |

**Decisions of the owner (2026-12-27):**

- [x] **A1. Sound files.** 8-bit effects in all three styles. The 75 files are
      deleted after the owner has heard every new sound, which also settles the
      missing licence of those files.
- [x] **A2. Volume in the pause.** Music falls from 20 % to 5 %, and effects go
      to 5 % too. A player with less than 5 % keeps their own volume.
- [x] **A3. Present players** keep the volume they have. In the pause the 5 %
      count for them as well. The new 20 % and 50 % apply to new players.
- [x] **A5. Style of the music (2026-12-28).** Fast techno, after the track the
      owner named ("No Copyright Techno Music, Very Fast", UFM Instrumental,
      YouTube `dKYiLzbR9xE`): slower or faster and more or less intense with each
      theme. Only the style: its licence allows the track behind videos and
      forbids taking it into, or adapting it for, other music. Every note is
      written for the game.
- [x] **A4. Place of the music display.** Large in the hangar and beside the
      volume sliders, small in the cockpit during play only where it has room.
      The preview of step 4 shows whether a phone has any.

**Steps, one pull request each:**

- [x] 1. **Mixer** (v0.97.0). Default volumes, a pause level with a smooth
      change, music changes in 0.4 s. A hidden page stays silent. The list of
      what has no sound stands below. The tap for the display comes with step 5,
      because nothing reads it before.
- [x] 2. **Music** (v0.100.0). Techno with a new melody (owner, 2026-12-28):
      `main` for the start screen, `slow` for the pause, `level`, `endless`, and
      the five bosses at 150 to 160 BPM. More bass and less treble after the
      first listening. A level builds up at 30 % and 65 % of its goal. Victory
      and Game Over stay. Every change between two pieces is smooth, and several
      bosses in Survival take turns (owner, 2026-12-28). *The owner listened to
      the themes and approved them.*
- [x] 3. **Effects** (v0.102.0). Every weapon, three sizes of explosion, 16 boss
      attacks with warning and hit, shield (on, hum, hit, empty), front and rear
      engine, hull alarm, buttons and hangar. The ship has no brake: the front
      engine sounds while it slows down. All of the list below has a sound. *The
      owner heard them all and approved them on 2026-12-28.*
- [x] 4. **Music display, preview.** Pictures in the three styles, for desktop
      and phone, with track, tempo, boss alarm and pause. *The owner approved
      them on 2026-12-28.*
- [x] 5. **Music display, built** (v0.104.0). 20 bars on one canvas,
      nothing drawn while hidden or muted. Its text is at least 12 px (Retro 8 px).
- [x] 6. **Clean-up** (v0.106.0). The 75 files, their entries in the asset
      documents and the "Old" buttons of the listening page are gone.

**Without a sound in v0.97.0:**

- Buttons: 191, of which only those of the hangar click. All 32 tabs, 37 sliders,
  switches and lists, and the opening and closing of the 23 windows.
- Shooting: a shot that hits an enemy or the ship, a beam or a toxic cloud that
  burns the ship.
- Ship: a weapon unlocked, a part raised one level, a damaged hull.
- Survival: a wave that starts or is beaten, a mission reached, a perk offered
  and chosen.
- Bosses: the last stand under 5 %.
- Tokens, parts and capacities share four sounds of other items.

**Points where the prompt gives way to a rule of the game:**

- Modern stays flat; glow and glass are for Futuristic only.
- No blurred glass over the moving field: blending there halved the frame rate
  (v0.95.3). The glass is painted instead.
- The red pulse of a boss stays below three flashes a second, and "Reduce motion"
  makes it steady.

**Done when** no event of the list is silent, no sound outlives its screen, the
frame rate in a boss fight is not lower than before, and the owner has heard and
approved the music and effects.

**Done on 2026-12-28.** In the last phase of the bosses of levels 15 and 75, in
Futuristic at 1900 x 960, the game ran at 59 to 60 frames a second with the
music display and at 60 without it, on the computer of the owner.

### 5.2 Survival levels that follow the player

**What the game has (audit of v0.96.0).** 16 enemies and 5 bosses with all their
numbers in `data/`, five kinds of mission, bosses every 15 levels, and one server
table with history for the ship setup of admins (`game_setups`), which is the
pattern for the presets. Shots, hits, kills and damage are counted for the
statistics. Difficulty grows with the level alone: a good and a weak player get
the same enemies.

**How it will work:**

1. **Threat of an enemy** = a sum of five shares from 0 to 1, each times its
   weight, times a factor for the kind: hull, damage each second, speed and
   size, cleverness of movement and aim, special abilities.
2. **Score of the player** = ship and weapons, levels cleared, kills for each
   ship lost, accuracy, hull kept. The last three waves count more than old ones.
3. **Budget of a level** = floor times level + score times a factor, between two
   limits. Enemies are bought from it, with a surcharge for strong pairs.
4. **Reinforcements** when 75 % of the threat falls in under 55 % of the expected
   time with more than 65 % hull: 25 to 35 % more budget, at most twice a level,
   with a warning and bonus points.

**Starting numbers.** The prompt gives those of point 4 and none for the weights.
Proposal: hull 1.0, damage 1.2, speed 0.8, cleverness 0.8, abilities 1.0;
player: ship 1.0, levels 0.8, kills 0.4, accuracy 0.6, hull 0.8, smoothing 0.4.
The budget is then set so that an *average* player meets the difficulty of
today; better players get more, weaker ones less. Step 3 shows the result as a
table before anything changes for players.

**Decisions of the owner (2026-12-27):**

- [x] **B1. High scores.** Points for a kill follow its threat, so harder waves
      pay more. Present scores stay on the board.
- [x] **B2. Bosses.** Every 15 levels as today, the first five in their order, up
      to five at once; after that the score of the player decides which. Smaller
      ships escort them, and at higher levels bosses do too. The report of step
      3 proposes from which level.
- [x] **B2a. Films with several bosses** (built, v0.97.0). The first films play
      one after the other, one for each boss. The last stand and the fall play
      for each boss when its turn comes.
- [x] **B3. Missions.** All five stay and their goals too; only the enemies
      change. Reinforcements come in "Kill 'em all" and "Keep 'em coming" only.
- [x] **B4. A published change** counts from the next level of every run, as in
      Santa Adventure, never in the middle of one.
- [x] **B5. Publishing** is for admins only, after the second sign-in step, with
      an entry in the staff log.
- [x] **B6. Santa Adventure** stays unchanged this season, because its skill level
      is set by the day.

**Steps, one pull request each:**

- [x] 1. **Threat and numbers** (v0.105.0). `data/difficulty.json` with its
      schema, and the threat of every enemy and boss. Nothing changes in play.
      Beside the measured damage to a scripted pilot the order of the 16 enemies
      agrees by 0.80 (1 is perfect); that of their points today by 0.17.
- [x] 2. **Score of the player** (v0.105.0). Counted inside the simulation from
      the run alone, kept in the saved run. Old saved runs start with an average
      score. A beam has no single shots, so its accuracy is the share of time on
      a target. A Survival run has one life, so kills count against hull lost,
      not against ships lost. The report of step 3 needs better scripted pilots:
      the present ones score too close together.
- [x] 3. **Levels** (v0.107.0, switched off). Planner, bosses, escorts,
      reinforcements and points by threat. *The owner approved the numbers on
      2026-12-28*: test pilots cleared 0 levels from 76 with one ship today
      (median) and 2 (weak), 3 to 4 (average) and 6 to 7 (strong) with the new
      levels. An average player meets the difficulty of today only from about
      level 95, because the start of today is too hard. No pilot got beyond
      level 93, so later levels are calculated and not played. The ships of the
      reinforcements pay like any other; there is no further bonus.
- [x] 4. **Server** (v0.108.0). Table `difficulty_presets`, public reading, and
      publishing and bringing back by admins, with every number inside its
      limits. No setting can make an enemy pay more than the dearest one of the
      campaign, so the limits against false scores hold. The game keeps the last
      answer for playing offline. Settings are not saved with a run: a loaded
      run plans its level anew and takes what is published then.
- [x] 5. **Panel for staff** (v0.108.0). *The owner approved the preview on
      2026-12-28.* 29 sliders in five groups, the chart, the next five levels,
      the enemies by threat, versions, test, factory numbers, copy and import.
      It stands in the Sandbox beside the sounds. The shares of each boss and
      each way of moving stay in `data/difficulty.json`.
- [x] 6. **Going live** (v0.109.0). Specification, manuals, published
      specification and privacy text in both languages, and the switch of
      step 3. The rules for the training are in `docs/training-bridge.md`. The
      owner played levels 90, 165 and 200 and found them right (2026-12-28).
- [x] 7. **Upgrades last for good** (v0.120.0, owner, 2026-12-28). Mastery,
      ship components and the Alien Laser of the campaign and Survival count
      together and are kept in the account after a cleared, lost or left level.
      Levels are still kept by saves alone.

**Points where the prompt gives way to a rule of the game:**

- The same start and the same input must give the same run, so the simulation
  reads no clock and no network. A published setting is handed to it at the start
  of a level and saved with the run.
- The fairness rules F1 to F11 hold: at most 16 enemies on the field, attacks at
  once as today, distance when they appear.
- History as in `game_setups`: the newest row counts and old rows are never
  changed, in place of an `is_active` mark. The way back stays one press.
- No secret header beside the sign-in: one leaked word would open the game.
- No `Ctrl+Shift+D`: browsers use it to bookmark all tabs.
- A run with settings under test never reaches a board or the statistics.

**The AI model.** What it has learned so far comes from the game of today. After
step 6 Survival has other enemies, and the model may play worse there. A copy of
v0.96.0 for the training keeps both apart.

**Done when** the report shows the approved difficulty for the three kinds of
player, Campaign and Santa Adventure play as before (same seeds, same runs), and
a published setting reaches a second device without a new version of the game.

### 5.3 Order

Sound first: every player hears it, and the warning of the reinforcements needs
it. Then Survival. Version 1.0 follows after both. The open points of the owner
(2026-12-27):

- [x] Game mode icons of unknown origin: replaced (v0.98.0).
- [x] The mode named after a film is now LemNet (v0.98.0).
- [x] Not tested on iPhone, iPad and Safari: the manual says so, and the game
      asks there before it starts (v0.98.0).
- [x] iPad: windows could not be tapped, because Safari lays the full screen
      over them; the game no longer asks for it there (v0.110.1).
- [x] The opening film also plays after a refresh on a computer (v0.98.0).
- [x] Sign-in, saves and high scores also from GitHub Pages and the local dev
      server (owner, 2026-12-28; v0.99.0). Not in Safari.
- [x] No glimpse of the game between the films of several bosses (v0.99.0).
- [x] The pause says why a practice run cannot be saved (v0.99.0).
- [x] A licence statement for the owner's own pictures and films: all rights
      reserved (owner, 2026-12-28; `docs/assets/asset-licensing.md`). The sounds
      needed none, because step 6 of 5.1 deleted them.
- [x] No film contains stock material of Canva, and no picture of somebody else
      was used as a template for Gemini (owner, 2026-12-28).
- [x] Moved forward (owner, 2026-12-28): the training on the simulation of the
      real game, so later rule changes reach it by themselves (v0.101.0,
      `docs/training-bridge.md`). `scripts/headless_bridge.mjs` stays until the
      owner changes over.
- [x] Autopilot: feed `status`, `ion` and `beam` to a model that takes them
      (v0.103.0). Names and shapes as agreed with the owner's trainer, in
      `docs/training-bridge.md`; the present file still loads.
- [x] When the rules of Survival are final: a list of them for the owner, who
      then starts the final training (v0.109.0, `docs/training-bridge.md`).
- [x] Tried by the owner (2026-12-28): the music display, Santa Adventure with
      an ordinary account, and saves, loading and high scores on GitHub Pages.

- [x] **Easier start for players who skipped the campaign** (owner, 2026-12-28;
      v0.119.0). Survival starts at level 76 for everybody, but their form
      starts lower: at 0.25 in place of 0.5 (chosen by the owner after 72 test
      flights). Their scores have a board of their own, "New pilots", also in
      the week.

## 6. Beta Test

Asked for by the owner on 2026-12-28, before version 1.0. The owner found the
first preview good, asked for more the same day and then gave the start; both are
below. Steps 1 to 3 are built (v0.110.0), step 10 too (v0.111.0), and step 4
with the first three surveys (v0.112.0).

### 6.1 Points for the owner

- [x] **C1. Privacy notice.** Finished in v0.108.1 with the name and address the
      owner gave; the part about applications came with v0.110.0. No lawyer has
      read it.
- [x] **C2. Age.** Testers are at least 18. Stored is an age group, no date of
      birth, and the country, no place.
- [x] **C3. Review.** Age group and gender stay hidden from the staff until the
      decision. Only admins decide, after the second sign-in step.
- [x] **C4. Role** (owner). `tester` is a role beside player, moderator and
      admin. It has the rights of an Ace, the surveys and problem reports.
- [x] **C5. Keeping.** Applications nobody confirmed: 24 hours. Rejected: 30
      days. Waiting list: 6 months. Accepted, answers and reports: until the
      test ends, then without a name.
- [x] **C6. Pictures.** Role icons and the achievement "Test Pilot" as in the
      second preview, all drawn for this game.
- [x] **C7. Surveys.** After 1, 6, 12, 24, 48 and 100 hours of play, each with at
      most six questions on what a tester has seen by then.

### 6.2 Steps

- [x] 1. **Applications.** Page in English and Croatian: one long page on a
      computer, on a phone cards that each fit the screen, turned by sliding or
      by Back and Next. A link confirms the address. A table of its own, limits
      as for the sign-up, privacy text.
- [x] 2. **Role and icons.** Role `tester`, an icon for each role beside the rank
      icon in the three styles, achievement "Test Pilot".
- [x] 3. **Review.** Tab "Applications" in the Staff tools with accept, wait and
      reject, each with a question first and an entry in the staff log. The page
      "Invite" moves into it. Emails in both languages.
      - A new tester gets a link of 7 days to choose a password, and the nickname
        is held until then.
      - Somebody with an account gets the role and a notice of it by email and in
        the game, no link (owner). A higher rank stays, and so does the
        nickname. The applicant learns nothing about accounts from the page.
- [x] 4. **Report a problem.** A button for testers in the pause window that adds
      level, style, device and version, and a list for the staff.
- [x] 5. **Surveys.** By active play time since the role was given, shown on the
      start screen and never in play, one at a time. After 3 days without an
      answer one email. All six are built (v0.112.0, v0.115.0). Whether a tester
      may be named in the credits is asked when the test ends.
- [x] 5b. **End of the test** (v0.117.0). "End the test" below the Beta team, for
      admins, with a question first: names off reports and answers, the role
      ends, and every tester gets the badge.
- [x] 6. **Beta team** (v0.116.0). On the page Feedback of the Staff tools: play
      time, accuracy, best level, surveys, reports and skill from 1 to 5 beside
      what the tester said in the application. The skill is the form of section
      13.3 of the design specification, which only Survival moves; until three
      levels of Survival are cleared it reads "not known yet". Results of each
      survey as counts and as a file.
- [x] 7. **Profile** (v0.118.0). Age group and gender, both optional and hidden
      from other players unless the player shows them; part of "Download my
      data".
- [x] 8. **Pilot portraits** (v0.118.0). With a tick in the profile, off by
      default, a new pilot takes age and sex from the profile in place of the
      lot. The privacy notice says so.
- [x] 9. **Ship level for testers** (v0.121.0, owner). After 6 hours of play as
      a tester, told by one email, a tester sets the ship in the hangar to a
      level from 1 to 10, and every part and weapon takes it, by the rule of
      the Santa ship (`santa-ship.ts`). "Own ship" switches it off. Such a run
      of Survival is a test: no high score, no saved game, no badges, no mark
      for the skill, and the tester's own run stays as it is. Its play time
      counts for the surveys, and a problem report names the level. Staff tools
      show how far each level comes, beside the testers' own ships.
- [x] 10. **Profiles in Staff tools** (owner, 2026-12-28). On the page of a player
      "View profile" shows what other players see. "View full profile", for
      admins only, shows everything whatever the player chose; each look is in
      the staff log and the privacy notice says so.
- [x] 12. **Pictures from testers** (v0.121.0, owner). Applicants agree to send
      screenshots and recordings when asked. Each survey wishes for two, and each
      tester has a folder on Google Drive, shared by the owner by hand.
- [x] 13. **Play recordings for the AI player** (v0.122.0, owner). The surveys at
      12 and 48 hours ask for 5 minutes or a few levels of play. A tester saves
      them as a small file of the controls in the pause window or at the end of
      a run; `scripts/export-play.ts` turns the files into training data
      (`docs/training-bridge.md`). Staff can save their own play too.
- [x] 14. **Mini bosses** (v0.123.0, owner, 2026-12-28). Ten levels of the
      campaign are fights with one or two small bosses with one random skill
      each, a target that moves between the two, and a reward at the start of
      the next level (`docs/game-design-spec.md`, Section 11.6).
- [x] 15. **Mini bosses in Survival** (v0.124.0, owner, 2026-12-29). Every fifth
      level without a big boss, from 80. Each boss with each skill has its own
      measured threat; the score of the player decides which and how many come
      (`docs/game-design-spec.md`, Section 13.0).
- [x] 16. **Useful items in the score of the player** (v0.125.0, owner,
      2026-12-29). Weight 0.3; items the ship cannot use, Azure Bombs and what a
      clear sweeps in do not count. A slider in the staff panel.
- [x] 11. **Call for testers.** The owner posts it on Reddit and Discord
      (already testing, 2026-12-30).

Steps 1 to 4 and the first survey come before the call; the rest can follow while
the test runs, each survey before a tester can reach its hour.

## 7. Android App

The whole app comes after version 1.0 (owner, 2026-12-29): first way A, then
way B. Until then nobody works on it.

| Way                  | For                      | Against                 |
| -------------------- | ------------------------ | ----------------------- |
| A. Site in the store | One game, updates itself | Needs a browser, online |
| B. Game packed in    | Offline, phone extras    | A release per update    |
| C. Rewritten         | Best speed and control   | A second game to keep   |

The rules of the store below were read on 2026-12-28 and are checked again
before each step.

### 7.1 First: the site in the store

D4 and D5 need the developer account (D1).

- [ ] **D1. Developer account** (owner). An account of a person made after
      13 November 2023 needs a closed test with at least 12 testers who stay in
      it for 14 days in a row before the app can be public. Beta
      testers with Android can be asked then.
- [ ] **D2. Trader or not** (owner). Every account declares it by
      1 February 2027. The store shows the address and phone number of a trader
      to everyone, from 1 March 2027.
- [x] **D3. No connection** (v0.114.0). A service worker shows a page of the
      game's own without a connection. The app would close with an error otherwise.
- [ ] **D4. Proof that the site belongs to the app:** the file
      `.well-known/assetlinks.json` in the build, with the key the store signs
      with. It needs the game at the root of its address.
      The host serves it (tested 2026-12-29 with a file in that folder: 200,
      `application/json`, no redirect). While the folder is missing, the address
      answers 403, because the main site refuses files that start with a dot.
- [ ] **D5. The app itself**, made from the web manifest, with its signing key
      kept by the owner outside the repository. A check on the owner's phone:
      sideways, full screen, sound, sign-in, saves.
- [ ] **D6. Store page** in English and Croatian: pictures, age rating, and a
      data safety form that agrees with the privacy notice. Texts and answers
      are drafted in `docs/android-store.md`; `legal.html#delete-account` is the
      page about deleting an account that the store asks for (v0.125.2). Still
      to do: the owner's word and the pictures.
- [x] **D7. The install offer** stays away inside the app (v0.125.2).

### 7.2 Then: the game packed in

- [ ] **D8. Plan** for playing the campaign offline, sign-in and saves from
      inside the app, updates, and vibration. Same name and store entry.

## 8. Final Audit Before Version 1.0

Asked for by the owner on 2026-12-29: five audits, each with a written report
first and the fixes after it. The prompts were written for an earlier state of
the game. What they ask for stays; where they differ, this holds:

| The prompts say                    | Here                                   |
| ---------------------------------- | -------------------------------------- |
| Stages 1 to 5 in that order        | Stage 4 first: the AI training waits   |
| Apply the balance changes          | The owner approves every number first  |
| `tsc` and tests after each stage   | `npm run validate:all`, as always      |
| `src/`, `worker/`                  | `js/`, `shared/`, `server/leaderboard` |
| Upright phones and tablets         | Turn notice upright; play is sideways  |
| Pause at 5 % for every sound       | The same; less if the player set less  |
| 3 new portraits a day              | One a day, and it costs a token        |
| `schema.sql` run by hand           | Migrations, run by the merge           |
| `wrangler deploy` by hand          | The merge deploys the server           |
| `JWT_SECRET`, `STAFF_ADMIN_SECRET` | Do not exist: sessions and second step |
| MySQL                              | There is none                          |
| Open rules on the picture store    | Private; the server hands them out     |

**Rules for all stages.** One stage at a time, one pull request each. The report
goes to `docs/audits/` before any code changes. Approved looks, the Retro
background, agreed rules and the files of the AI model are not touched. Nothing
is deleted without proof that nothing uses it, and no record of origin or
licence is deleted at all. A finding that would change the look or the rules is
a question to the owner, not a fix.

### 8.1 Stages

Every single task and its state stand only in the
[checklist](audits/checklist.md).

- [x] **S4. Logic and balance** (`04-logic-mechanics-balance-audit.md`).
      Campaign, Survival, hangar, bosses, mini bosses, win and loss. Look for
      dead ends and state left over between runs. Test flights with the bots of
      `tests/helpers/` and a table of all numbers: value now, effect, proposal,
      reason. The Word document about the upgrades is compared with the game.
      Bugs are fixed at once; numbers wait for the owner.
- [ ] **S1. Code** (`01-code-architecture-audit.md`). Double and unused code,
      two sources for one fact, modules with two jobs (the longest first),
      listeners, timers and sound nodes that stay alive, time per frame.
      C7 is done since v1.1.2; only C10 remains.
- [x] **S2. Looks and screens** (`02-visuals-vfx-responsive-audit.md`). Every
      window and the game in three styles and two languages, sideways at 667 x
      375, 844 x 390, 1024 x 768, 1280 x 800, 1366 x 768, 1920 x 1080 and
      2560 x 1440, plus the turn notice upright. This includes the windows not
      seen on screen yet: report window, later surveys, Beta team, "End the
      test", install window, page without a connection, reward of a mini boss.
      The sandbox too: tabs in sensible groups and one design (owner,
      2026-12-29).
- [x] **S3. Sound** (`03-audio-sfx-music-audit.md`). Every change of theme,
      loops, 20 % and 50 % for new players, 5 % in the pause, first press,
      a sound for each weapon, boss attack and button, no sound left hanging.
- [x] **S5. Tests** (`05-test-coverage-qa-audit.md`). Coverage is 94.2 % of
      lines. Files without unit tests run only in the browser gate or not at
      all (`tester-desk.ts`, `tester-api.ts`, `santa-door.ts`, `santa-api.ts`,
      `scene-setup.ts`, `fatal-error.ts`): risk decides, not the percentage.
- [x] **S6. Summary** (`00-pre-release-summary.md`): results, changed numbers,
      what was not tested.

### 8.2 Release

- [x] Tables of the live database, server settings, the budget of 10,000
      neurons a day and the backup are checked by reading only.
- [x] Findings of the beta test are fixed (all fixed, tested, reported OK, and
      closed, owner, 2026-12-31).
- [x] Owner on the live site: a new account with its first portrait, change of
      style, a new portrait with a token and the refusal without one, sound,
      a Survival run past a boss, phone, tablet and computer (all checked and
      working OK, owner, 2026-12-31).
- [x] Last full check, version 1.0, merge, cPanel (v1.0.0 answers on the live
      site since 2026-12-31).

## 9. Wingmen

Asked for by the owner on 2026-12-29: friendly wingmen in Survival, called by
three collectables, and three roles of the AI model that can fly them, ready for
the training before version 1.0. Rules and numbers:
`docs/game-design-spec.md`, section 13.5.

Readiness plan: `docs/architecture/wingmen-ai-readiness.md`.
Baseline tracker: `docs/tracking/ai-baseline-results.md`.
Autopilot plan: `docs/architecture/autopilot-readiness.md`.

- [x] Pickups Berserker support, Sentinel support and Pirate support in three
      styles (look approved 2026-12-29).
- [x] The wingmen in the game, flown by fixed rules (v0.131.0; look approved
      2026-12-29).
- [x] What a model sees of a wingman and three roles after `admiral` in
      `SHOOTER_ROLES`: 7 Berserker, 8 Sentinel, 9 Pirate, with rewards of their
      own (`docs/training-bridge.md`, "Wingmen of Survival").
- [x] The trainer adds three rows to its table of roles and trains them
      (2026-12-31).
- [ ] Each role beats the fixed rules. Only the Pirate does, by little; the
      Berserker and the Sentinel stay below (section 11.2).
- [x] Owner: flown on the website by the fixed rules for 1.0 (owner,
      2026-12-30). The model needs its runtime in the site (about 29 MB) and a
      wider security policy, so it waits until after 1.0.

## 10. LemNet and Its Admiral

Asked for by the owner on 2026-12-29, before version 1.0. The player fights round
after round against enemies that an AI, the Admiral, buys and commands.

Rules of the owner:

- Every enemy, mini boss and boss has a cost: its threat in Survival.
- The Admiral gets a fresh budget each round. It starts at the cost of three teal
  Rammers (3.4) and rises every round.
- It first picks a strategy, then the best enemies for it within the budget.
- In the fight it controls all enemy units to carry the strategy out.
- It learns to track how the player moves and what it does, adapts its strategy
  to that and orders its units accordingly.

The present role `admiral` flies the ship of the player with reversed rewards. It
can do none of this and is not trained any more.

### 10.1 Approved by the Owner on 2026-12-29

- **Budget:** 3.4 in round 1 and 1.13 more (one teal Rammer) each round, at most
  60 from round 52 on, the limit of Survival. What is left over is lost.
- **On the field:** at most 10 enemies at once; the Admiral sends the others
  when it wants. At most one big boss a round.
- **One scale for bosses:** mini bosses were rated by flights and big ones by a
  formula, so a mini Meteor Commander costs up to 6.1 and the big one 4.8. All
  are rated by flights before they get a price. Done on 2026-12-29: 16 fights
  each with a plain ship and with one at level 4, by a pilot that reacts late,
  against ships of a known price. The prices are in `data/lemnet.json`.
  Flown again on 2027-01-01 (v1.1.5), 60 fights each, because mini bosses had
  stopped after two attacks. An Azure Bomb takes 17 % of a boss here. The Cosmic
  Horror came out at 60.6 with an error of a sixth and costs 58, so that the
  largest budget pays for it and a ship beside it; mini bosses above 60 are too
  dangerous to be bought:

| Boss              | Big one | Mini ones, by skill |
| ----------------- | ------: | ------------------: |
| Meteor Commander  |    10.0 |         5.8 to 16.2 |
| Biohazard Titan   |    12.4 |         1.9 to 23.6 |
| The Machine       |    14.4 |         5.1 to 50.8 |
| Skull Reaper      |    31.6 |        22.4 to 74.2 |
| Cosmic Horror     |    58.0 |         4.8 to 63.7 |

- **Strategies:**

| Strategy          | What the Admiral does                                  |
| ----------------- | ------------------------------------------------------ |
| Swarm             | many cheap ships from all sides at once                |
| Crossfire         | Shooters on two sides, so one dodge meets another shot |
| Hammer and anvil  | beams close the ways out, Rammers drive the player in  |
| Siege             | keeps away, wears the shield down, guards the pickups  |
| Elite strike      | few strong ships that attack together                  |
| Ambush            | holds half back until the player has used the Shield   |
| Flagship          | a boss or mini boss with ships that guard it           |

- **Fairness:** warnings, cooldowns, speeds and damage of the units stay. The
  Admiral decides where they go, whom they attack and when.

### 10.2 Steps

- [x] Owner: strategies, budget and limits approved.
- [x] One price list for all units, computed from the data.
- [x] The round in the simulation: buy, fight, next round.
- [x] The Admiral watches the player: course, turns, favourite area, fleeing,
      Shield and Star Power; it gives up a tactic that takes nothing off it.
- [x] Orders for units and bosses instead of their own movement.
- [x] An Admiral by fixed rules, as the first opponent and as the bar that a
      model must beat.
- [x] A bridge for the training with two parts, the buyer (once a round) and the
      commander (several times a second), with inputs and rewards of their own.
      The inputs hold the movement and actions of the player over time, and the
      model has a memory, so it can learn a player during a run.
      Opponents are the test pilot and the trained player model.
- [x] Look of the mode: the owner approved the mock-up on 2026-12-29.
- [x] The mode playable for admins (v0.132.0): cards before and after a round,
      the fleet and the messages of the Admiral, in three styles.
Readiness plan: `docs/architecture/lemnet-rollout-plan.md`.

- [x] The Admiral trained, first round (2026-12-31).
- [x] It beats the fixed rules by every measure of the readiness plan
      (2027-01-02, section 11.2).
- [x] It takes over in the game, for admins first (v1.2.0). It runs in plain
      TypeScript from a file of 2.2 MB, so the runtime of 29 MB and the wider
      security policy, which the owner approved on 2027-01-02, are not needed.
- [ ] Owner: play against it. No person has measured it yet.
- [ ] The mode for every player, kept admin-only until the Admiral is trained
      (owner, 2026-12-30); then decide board, statistics and whether a round can
      be saved.

## 11. Open After Version 1.0

Collected on 2027-01-01 from every document in `docs/`, the code, the open pull
requests and the folder of the trainer. Each item has its box in the section
named with it; this table only says what is left, who moves next and what it
waits for.

### 11.1 Everything Open

| Item                               | Where      | Next | Waits for           |
| ---------------------------------- | ---------- | ---- | ------------------- |
| C10: script of the workbench page  | 8.1        | Code | nothing             |
| Exchange of Red Rockets (Santa)    | Santa plan | Code | owner: design       |
| Wingmen flown by the model         | 9          | AI   | Berserker, Sentinel |
| Playing the trained Admiral        | 10.2       | You  | nothing             |
| LemNet for every player            | 10.2       | Code | your verdict on it  |
| Autopilot by the model, for staff  | its plan   | AI   | a measured baseline |
| Sign-in of every tier, live        | completion | You  | nothing             |
| Developer account, trader (D1, D2) | 7.1        | You  | D2 by 1 February    |
| Site proof, app, page (D4 to D6)   | 7.1        | Code | D1                  |
| Playing offline (D8)               | 7.2        | Code | D5                  |
| Native version                     | its plan   | Code | owner: start        |

"You" is the owner, "AI" the training suite. The plans named are
`docs/events/santa-season-2026.md`, `docs/architecture/autopilot-readiness.md`,
`docs/tracking/completion-report.md` and
`docs/architecture/godot4-native-plan.md`.

### 11.2 State of the Training (2027-01-02)

Measured with the real game on worlds that no training used.

- **Admiral.** It passes all five measures. Over 400 runs the test pilot loses
  to it in 93 %, to the fixed rules in 45 %. The 81 % written here before came
  from a run in which the fixed rules bought the fleet after every boss; the
  training had the same fault. It is repaired (v1.2.0), the model is not trained
  again. No person has played against it yet.
- **Campaign, levels 1 to 15.** More practice by reward did not help with the
  bosses. Lessons do: the model flies, and the scripted pilot says at every step
  what it would do (`docs/training-bridge.md`, "Lessons of the Scripted
  Pilot"). Since v1.1.8 it also says what every other move would cost, and that
  made the difference. Wins in 100 fights each:

  | Fight               | Before | Round 1 | Round 2 | With costs |
  | ------------------- | ------ | ------- | ------- | ---------- |
  | Level 7, mini boss  | 45     | 87      | 83      | 99         |
  | Level 11, mini boss | 6      | 42      | 47      | 88         |
  | Level 15, big boss  | 9      | 60      | 50      | 93         |

  A second test on 300 other fights gave 272 wins against 184 of round 1. The
  normal levels up to 14 rose from 108 to 143 and now 211 of 240 cleared;
  levels 10 and 14 are the weakest with 12 of 20 each.
- **Wingmen.** Berserker and Sentinel were trained again and lie far below the
  fixed rules: rewards of at most 1.0 against 12.7, and 0.1 against 9.7. More
  training from there is not worth it. The Pirate passes by little.
- **Styles for the player's ship.** The suite (v16.9.352) has three new roles
  for it, numbers 10 to 12: Berserker, Sentinel and Pirate. The inputs are the
  same, so the game loads such a model, but its role list ends at 9. No result
  of a training with them was found.
- **In the game.** The Admiral commands LemNet since v1.2.0, in plain
  TypeScript (`js/modules/ai/neural-layers.ts`). No model of the player's ship
  or of a wingman flies in the game. They are made of other layers, so they need
  either the same work or the runtime of 29 MB with a wider security policy.

### 11.3 Order

1. C10 in small steps, each with the whole browser gate.
2. The owner plays LemNet against the trained Admiral (in the game since v1.2.0).
3. The same lessons for Berserker and Sentinel, with the fixed rules of the
   wingmen as their pilot.
4. LemNet opens with its board, statistics and saves, as decided on 2026-12-31
   (`docs/architecture/lemnet-rollout-plan.md`).
5. The Android app once the owner has the developer account.
