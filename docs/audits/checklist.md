# Checklist of the Final Audit

Every task of the audit prompts of 2026-12-29, and everything the audits found,
in one list. The [plan](../implementation-plan.md), section 8, holds the rules
and the order; the reports beside this file hold the reasons. A box is ticked
only when the work is done and tested. A new finding is added here in the same
commit as in its report.

This list is the only place that says what is done and what is open. A test
compares its boxes with those of the reports. "Full checks" are all gates
together; they last ran on v1.1.2.

| Stage      | Report                                | State              |
| ---------- | ------------------------------------- | ------------------ |
| S1 Code    | `01-code-architecture-audit.md`       | C10 is left        |
| S2 Looks   | `02-visuals-vfx-responsive-audit.md`  | Done               |
| S3 Sound   | `03-audio-sfx-music-audit.md`         | Done               |
| S4 Balance | `04-logic-mechanics-balance-audit.md` | Done               |
| S5 Tests   | `05-test-coverage-qa-audit.md`        | Done               |
| S6 Summary | `00-pre-release-summary.md`           | Written            |

## Open now, in short

- [x] Full checks and one pull request for all audit changes
- [x] Time per frame (S1): 60 frames a second in every scene measured
- [x] Browser gate (C7), v1.1.2
- [ ] Workbench page (C10)
- [x] Rest of the looks (S2)
- [x] Owner: listened on the live site
- [x] Release 1.0 (S6)
- [x] Trained Admiral in LemNet, for admins (v1.2.0)

## S1. Code

Tasks:

- [x] Rules and skills read; report written before the changes
- [x] Double code, and rules or numbers with two homes
- [x] Unused files, texts, styles and imports
- [x] Listeners, timers and pictures that stay alive
- [x] Strict types: no `any`, no silenced check
- [x] The Worker and the sandbox read line by line
- [x] Time per frame measured on 2026-12-29: Full HD, three styles, campaign 11
      and 75, Survival 135, 230 and 300. Work 0.6 to 1.1 ms a frame, 95 % below
      3.1 ms of the 16.7 ms there are; a few single stops while pictures load

Found:

- [x] **C1.** `js/main.ts` did too much: 1,075 lines, now 861, only wiring
- [x] **C2.** The rule about rights to save existed twice
- [x] **C3.** Level rules existed twice
- [x] **C4.** "Is the fight on" existed nine times
- [x] **C5.** Dates and names of countries were written by copies
- [x] **C6.** Small copies: skip keys, expired links, length of a day
- [x] **C7.** `scripts/validate-browser.ts` had 2,575 lines; now 21 files in
      `scripts/gate/`, the longest with 375
- [x] **C8.** Nine errors in the Worker:
  - [x] An error was shown for a changed password, address or deleted account
        while the mail server was down
  - [x] A lost connection to the mail server could stop the daily job
  - [x] A beta application kept the old address
  - [x] Old links still worked after a new password or address
  - [x] A player banned during a run could still reach the board
  - [x] A campaign run that went on into Survival was not linked to the player
  - [x] Old play time paid for new tokens again with every loaded save
  - [x] A damaged profile address gave an internal error
  - [x] The daily job could stop at a deleted moderator
- [x] **C9.** Four errors in the sandbox:
  - [x] Arrow keys and Space did not work on sliders and boxes
  - [x] A held key stayed pressed when the window lost the keyboard
  - [x] With two quick changes the older style could stay
  - [x] Numbers of the beam and the extra guns were copies
- [ ] **C10.** About 1,150 lines of script inside the workbench page, read by no
      check; four parts moved into modules in v0.128.16, five in v0.128.19, the
      fight in v1.1.3. Next: the picture library, the painter of the ship
- [x] **C11.** "Mini-boss" meant the big Survival bosses, in the code, the HUD,
      the perk window and the manual
- [x] **Q1.** F8 recorded for every player; now only on the development server
- Known limit: small false statistics add up, but reach only the own badges

## S2. Looks and Screens

Tasks:

- [x] Every window measured in three styles, two languages and seven sizes, 667
      x 375 to 2560 x 1440: cut text, overlaps, parts off the screen, side
      scrolling, missing pictures
- [x] The same with real, long content: profile, scores and staff tools, in
      three styles, on a phone and a big screen
- [x] The same windows looked at with own eyes, with contrast
- [x] Ships, enemies, shots, icons and four of five bosses in every style
- [x] The last boss (level 75) in three styles, looked at on 2026-12-29: no
      faults
- [x] Clear pixels in Retro, plain shapes in Modern, glow in Futuristic
- [x] Animations: engines, muzzle flash, shield hits, phases of bosses,
      explosions, shaking, buttons and windows; all end cleanly
- [x] HUD in every mode and size
- [x] Turn notice on an upright phone (390 x 844)
- [x] Seen for the first time: report, a later survey, install, page without a
      connection
- [x] Beta team and "End the test"
- [x] Seen on 2026-12-30: reward of a mini boss, "Ship level" on a phone, the
      hangar with real content
- [x] Unused pictures searched

Found:

- [x] **V1.** Words cut off in three select boxes of Retro
- [x] **V2.** The mark of a select box was a thin line, now an arrow
- [x] **V3.** Long content: a squeezed name on the page of a tester, old rows
      under an error, tabs half out of sight, numbers without separators
- [x] **V4.** The gauges stood 70 px too high, on the record of the best player
- [x] **V5.** A record holder with twelve letters left the screen in Retro
- [x] **V6.** Dark words on a dark button in the two notices of Futuristic
- [x] **V7.** The sandbox looks like four programs, without links between them
- [x] **V8.** Workbench: eleven groups by history, not by task
- [x] **V9.** Controls without effect in the style on show
- [x] **V10.** Start points of shots do not follow the style
- [x] **V11.** Small faults: missing numbers, forgotten settings, small targets
- [x] **V12.** Windows had to be scrolled on phones; now cards to swipe
- [x] **V13.** Test ship bar overlapped the hangar card at 667 x 375

### Sandbox (owner, 2026-12-29)

The four pages: workbench, showroom, Survival difficulty, sounds.

- [x] Audit of every tab and every control: what it does, whether it works,
      double or useless ones, names, order, keyboard, contrast
- [x] Tabs grouped in a sensible order, on every page the same way
- [x] One design for all controls: sliders with their number, switches, colours,
      lists, buttons, files, notes and messages
- [x] One look for the whole sandbox: head with links between the four pages,
      colours, fonts, spacing, panels, phone and tablet, from one stylesheet
- [x] Pictures of the new design shown to the owner before it is built
- [x] Every control tested before and after; saved sessions and files still open
- [x] On a phone cards to swipe in place of long pages
- [x] A round menu in place of the head and the tabs, in the look of each style
      (mock-up approved by the owner on 2026-12-29)
- The rest of the page script moves into modules under C10

## S3. Sound

Tasks:

- [x] Each theme starts at the right moment: start screen and hangar, pause,
      levels, Survival, five bosses, end of a run, victory
- [x] Loops without a gap, layers that build up, one theme fading into the next
- [x] 20 % music and 50 % effects for new players; the choice is stored
- [x] 5 % in the pause, less if the player set less
- [x] Sound begins with the first press where the browser asks for one
- [x] A sound for every weapon, power-up, boss attack, hit and explosion
- [x] Shield, engines, brake, beam and alarm start and end cleanly
- [x] Every button sounds: a click, a latch in the hangar, tabs, switches and
      sliders of their own
- [x] Heard on the live site after the merges (owner, 2026-12-29)

Found:

- [x] **Q1.** Mini bosses always played the calmest layer of the boss music; now
      it builds up as they lose their hull

## S4. Logic and Balance

Tasks:

- [x] Course of a run in Campaign, Survival, hangar, bosses, win and loss
- [x] Dead ends, hits, times without damage, state left from the last run
- [x] The Word document about the upgrades compared with the game
- [x] Table of numbers with reasons, shown to the owner
- [x] Test flights of campaign levels 1 to 15, 12 seeds each: every level can
      be cleared, none got stuck, same results as v0.125.1. Hardest for the
      test pilot: levels 3, 9 and 14 (1 of 12), level 10 (2 of 12)
- [x] Test flights with the approved numbers (2026-12-30, v0.134.0)

Found:

- [x] **L1.** An empty gun after "Continue"
- [x] **L2.** The specification promised 3 lives after "Continue"
- [x] **L3.** The Word document about the upgrades was out of date
- [x] **L4.** A loaded run could lose a larger shield of older versions
- [x] **L5.** A damaged Santa save would have stopped the start
- [x] **N1.** Survival goes on from the latest checkpoint or a save; upgrades
      are never set back
- [x] **N2.** Welding Set repairs at least 10 %
- [x] **N3.** Bullet Pack holds at least 5 %
- [x] **N4.** Battery Pack holds at least 5 %
- [x] **N5.** Rear Jets reach at most 2 times the speed

## S5. Tests

Tasks:

- [x] Map of what no test reaches
- [x] Risk check: collisions, damage, drops, win and loss
- [x] Risk check: wanted threat, waves, bosses, reinforcements
- [x] Risk check: levels of sound, pause, change of theme, loops
- [x] Risk check: styles, portraits, HUD, staff tools
- [x] Risk check: sign-in, portrait limits, published difficulty
- [x] Tests for tester desk, door and client of Santa Adventure, scenes, fatal
      error and the start of a run
- [x] Whole suite with coverage, build and browser gate

Found:

- [x] **T1.** The reason why a Santa run stopped was lost when the server did
      not answer

## S6. Summary and Release

- [x] Summary with links to all reports, changed numbers and what was not tested
- [x] All gates passed, one pull request, merged by the owner
- [x] Look into the build: recorder of F8, AI code and fixtures of the browser
      gate are not in the published site
- [x] Live database, server settings, 10,000 neurons a day and the backup
      checked by reading only
- [x] LemNet with an Admiral by fixed rules, for admins (v0.132.0)
- [ ] The trained Admiral (`docs/implementation-plan.md`, section 11.2)
- [x] Findings of the beta test fixed (owner, 2026-12-31)
- [x] Owner on the live site (2026-12-31): new account with its first portrait,
      change of style, new portrait with a token and the refusal without one,
      sound, a Survival run past a boss, phone, tablet and computer
- [x] Version 1.0, merge, cPanel (2026-12-31)

Found:

- [x] **R1.** Thrust and active shield did not count in the campaign
- [x] **R2.** The hangar did not say why a value stood still

## Asked for in the prompts, but not done on purpose

- A new portrait costs a token and is limited to one a day, not three.
- MySQL, `JWT_SECRET`, `STAFF_ADMIN_SECRET` and a public picture store do not
  exist here; the Worker is deployed by the merge.
- Play on an upright phone: the owner decided on sideways only.
- Changes of balance are not made without the owner's word.
- The stages run without sub-agents.
