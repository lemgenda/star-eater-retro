# Checklist of the Final Audit

Every task of the audit prompts of 2026-12-29, and everything the audits found,
in one list. The [plan](../implementation-plan.md), section 8, holds the rules
and the order; the reports beside this file hold the reasons. A box is ticked
only when the work is done and tested. A new finding is added here in the same
commit as in its report.

State on 2026-12-29 (v0.128.11). "Full checks" are all gates together; they
have not run since v0.125.1 and wait for the end of the AI training.

| Stage      | Report                                | State              |
| ---------- | ------------------------------------- | ------------------ |
| S1 Code    | `01-code-architecture-audit.md`       | Mostly done        |
| S2 Looks   | `02-visuals-vfx-responsive-audit.md`  | Begun              |
| S3 Sound   | `03-audio-sfx-music-audit.md`         | Read, not listened |
| S4 Balance | `04-logic-mechanics-balance-audit.md` | One step left      |
| S5 Tests   | `05-test-coverage-qa-audit.md`        | Full run left      |
| S6 Summary | `00-pre-release-summary.md`           | Not begun          |

## Open now, in short

- [ ] After the AI training: test flights of campaign levels 1 to 15 (S4)
- [ ] After the AI training: full checks of three branches, one pull request
      each: the small one (v0.125.3), balance (v0.128.1), code, looks, sound
      and tests (v0.128.11)
- [ ] After the AI training: time per frame (S1)
- [ ] Rest of `main.ts` (C1), workbench page (C10), browser gate (C7)
- [ ] Most of the looks (S2)
- [ ] Owner: music of the mini bosses (S3, Q1), mark of the select boxes (S2,
      V2); listen on the live site
- [ ] Summary and release (S6)

## S1. Code

Tasks:

- [x] Rules and skills read; report written before the changes
- [x] Double code, and rules or numbers with two homes
- [x] Unused files, texts, styles and imports
- [x] Listeners, timers and pictures that stay alive
- [x] Strict types: no `any`, no silenced check
- [x] The Worker and the sandbox read line by line
- [ ] Time per frame measured

Found:

- [ ] **C1.** `js/main.ts` does too much: 1,075 lines, now 882. The ranks and
      the sound switches are left
- [x] **C2.** The rule about rights to save existed twice
- [x] **C3.** Level rules existed twice
- [x] **C4.** "Is the fight on" existed nine times
- [x] **C5.** Dates and names of countries were written by copies
- [x] **C6.** Small copies: skip keys, expired links, length of a day
- [ ] **C7.** `scripts/validate-browser.ts` has 2,546 lines; split it last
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
- [ ] **C10.** About 1,600 lines of script inside the workbench page, read by no
      check; move them into modules in small steps
- [ ] **C11.** `isMiniBossLevel` means the levels of the big Survival bosses; an
      old name that misleads since there are real mini bosses
- [x] **Q1.** F8 recorded for every player; now only on the development server
- Known limit: small false statistics add up, but reach only the own badges

## S2. Looks and Screens

Tasks:

- [x] Every window measured in three styles, two languages and seven sizes, 667
      x 375 to 2560 x 1440: cut text, overlaps, parts off the screen, side
      scrolling, missing pictures
- [ ] The same with real content: profile, staff tools, scores, hangar
- [ ] The same windows looked at with own eyes, with contrast
- [ ] Ships, enemies, bosses, shots and icons in every style
- [ ] Clear pixels in Retro, plain shapes in Modern, glow in Futuristic
- [ ] Animations: engines, muzzle flash, shield hits, phases of bosses,
      explosions, shaking, buttons and windows; all end cleanly
- [ ] HUD in every mode and size
- [ ] Turn notice on upright phones and tablets
- [x] Seen for the first time: report, a later survey, install, page without a
      connection
- [ ] Not seen yet: Beta team, "End the test", reward of a mini boss, "Ship
      level" on a phone
- [x] Unused pictures searched

Found:

- [x] **V1.** Words cut off in three select boxes of Retro
- [ ] **V2.** The mark of a select box is a thin line, not an arrow (owner)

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
- [ ] Heard on the live site after the merges (owner)

Found:

- [ ] **Q1.** Mini bosses always play the calmest layer of the boss music.
      Should it grow? (owner)

## S4. Logic and Balance

Tasks:

- [x] Course of a run in Campaign, Survival, hangar, bosses, win and loss
- [x] Dead ends, hits, times without damage, state left from the last run
- [x] The Word document about the upgrades compared with the game
- [x] Table of numbers with reasons, shown to the owner
- [ ] Test flights of campaign levels 1 to 15, with more seeds
- [ ] Test flights with the approved numbers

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
- [ ] Whole suite with coverage, build and browser gate

Found:

- [x] **T1.** The reason why a Santa run stopped was lost when the server did
      not answer

## S6. Summary and Release

- [ ] Summary with links to all reports, changed numbers and what was not tested
- [ ] All gates passed on each branch, one pull request each, merged by the
      owner
- [ ] Look into the build: recorder of F8, AI code and fixtures of the browser
      gate are not in the published site
- [ ] Live database, server settings, 10,000 neurons a day and the backup
      checked by reading only
- [ ] Findings of the beta test fixed
- [ ] Owner on the live site: new account with its first portrait, change of
      style, new portrait with a token and the refusal without one, sound, a
      Survival run past a boss, phone, tablet and computer
- [ ] Version 1.0, merge, cPanel

## Asked for in the prompts, but not done on purpose

- A new portrait costs a token and is limited to one a day, not three.
- MySQL, `JWT_SECRET`, `STAFF_ADMIN_SECRET` and a public picture store do not
  exist here; the Worker is deployed by the merge.
- Play on an upright phone: the owner decided on sideways only.
- Changes of balance are not made without the owner's word.
- The stages run without sub-agents.
