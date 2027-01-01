# Audit 1: Code and Architecture

Final audit before version 1.0, [plan](../implementation-plan.md) section 8.
Started on 2026-12-29 on v0.128.1. What is done and what is
open stands only in the [checklist](checklist.md).

## What was checked

- Searched, all 496 modules of the game, `shared/` and the Worker: circular
  imports, imports from the simulation into drawing, sound and windows, silenced
  checks, unsafe HTML, leftover notes, helpers with the same name.
- Searched, all stylesheets: names that no page or script mentions.
- Read: `js/main.ts`, screen loops, sound decks, pictures held in memory.
- Read line by line: sign-in, sessions, saves, tokens, scores, staff, beta test
  and emails in the Worker.

## Findings

In the game itself no error that a player would notice was found so far. The
Worker had some (C8).

### To fix

- [x] **C1. `js/main.ts` does too much.** 1,075 lines, nearly all in `boot`.
      The rule says it only builds services and wires them. The
      recording for the AI training (v0.128.3), the fixtures of the browser gate
      (v0.128.7) and the start of a run (v0.128.10) have moved out,
      then the ranks and the sound switches (v0.128.14). The 861 lines left wire
      things together; no rule of the game stands there any more.
- [x] **C2. A rule about rights exists twice.** `rightOfSlot` says which right a
      save needs, once in `js/modules/saves/save-writer.ts` and once in
      `server/leaderboard/src/routes/progress.ts`. It belongs in `shared/`.
- [x] **C3. Level rules exist twice.** `campaignEnd`, `isMiniBossLevel` and
      `mostBosses` are in `js/modules/progression/level-planner.ts` and again in
      `shared/score-bounds.ts`. If only one changes, the server could refuse
      honest scores.
- [x] **C4. "Is the fight on" existed nine times.** Among others in
      `collision-system.ts`, `survival.ts`, `star-power-aura.ts` and
      `nose-beam.ts`.
- [x] **C5. Dates and names of countries are written by copies.** The same
      format in `profile-dialog.ts`, `staff-panel.ts`, `staff-feedback-view.ts`,
      `staff-profile-view.ts` and `staff-beta-view.ts`.
- [x] **C6. Small copies.** Keys that do not skip a film and the start limit of
      a film (`opening.ts`, `scene-player.ts`), the answer for an expired link
      (`routes/auth.ts`, `routes/beta.ts`), `clamp` (`hangar-bubble.ts`), and
      the length of a day in seven files.
- [x] **C7. `scripts/validate-browser.ts` had 2,575 lines.** Split by subject in
      v1.0.2, without changing a check: what it finds, the pages, the account,
      Stage 1, layout, screens, the game and eight steps on the workbench, in
      `scripts/gate/`.

- [x] **C8. Errors in the Worker** (v0.128.8). Each has a test in
      `server/leaderboard/test/audit-worker.test.ts` that failed before.
      1. With the mail server down, a changed password, a changed address and a
         deleted account were answered with an error, although they were done.
      2. A lost connection to the mail server was not known as a mail error, so
         one could stop the daily job or the answer to an application.
      3. After a change of address the beta application kept the old one. It was
         then not in the export and stayed when the account was deleted.
      4. Links sent before a new password or address went on working for up to
         15 minutes, so somebody with the old password could still move the
         account to their own address.
      5. A player banned during a run could still put its score on the board.
      6. A campaign run that went on into Survival was not linked to the player,
         so a ban did not hide its score.
      7. Each time a save was continued, its old play time paid for new tokens.
      8. A profile address that is no valid text gave an internal error.
      9. The daily job could stop at a deleted moderator who had banned a
         deleted player.

- [x] **C9. Errors in the sandbox** (v0.128.9). Only staff use it; no player
      was affected.
      1. The arrow keys could not move a slider and Space could not tick a box:
         the page kept these keys for the ship.
      2. A key held while the window lost the keyboard stayed pressed, so the
         ship flew on by itself.
      3. With two quick changes of style the older one could arrive last and
         stay. The game itself loads one style after another.
      4. Numbers of the beam and the ranks of extra guns were copied from
         `data/arsenal.json`.
- [ ] **C10. The workbench has about 1,600 lines of script inside its page.**
      `sandbox/starship-sandbox.html` is the only code that neither the type
      check nor ESLint reads. Move it into modules in small steps. First step
      in v0.128.16: the end of a beam, the upgrade sliders, the exact values and
      the weapon choice. Second step in v0.128.19: tabs, mount points, flight
      settings, test settings and questions. Third step in v1.0.3: the fight of
      the ship against the bots; about 1,150 lines are left.

- [x] **C11. An old name misled.** `isMiniBossLevel` and `miniBossFirst` meant
      the levels of the big Survival bosses. Since v0.124.0 there are real mini
      bosses beside them. The player read it too: the HUD, the choice of a perk
      and the manual said "mini-boss". Corrected in v0.128.14.

### Known limit

- Statistics come from the player's own device. The Worker refuses what is
  impossible in one report, but many small false reports add up. They change only
  the player's own badges, profile and hours as a tester, never a score board.

### Decided by the owner

- [x] **Q1. Recording with F8.** Any player who pressed F8 on the website started
      a hidden recording for the AI training. It grew until F8 was pressed again
      and was then saved as a file on the player's own device. This was on
      purpose (v0.76.2). Beta testers now have a recorder with a button.
      Decided on 2026-12-29: only on the development server, like F9. Built in
      v0.128.3.

### Suspected and cleared

- **Unused files:** 596 of the 609 files under `assets/` are loaded by the game.
  The other 13 are the licence of a font, ten icons for the later game modes, and
  the older Modern drawings of the present and the nickname token, which were
  brought back on purpose. Nothing was deleted.
- **Unused texts:** one of 1,116, `touch.stick`. Removed.
- **Double code:** a search for six equal lines in a row in 534 source files
  found nine places. Three are pixel pictures, the others lists of fields and
  reads of a few lines. None holds a rule or a number of the game.
- **Listeners:** all of them are added once, end with the element they belong
  to, or are taken away again.

- No circular imports, and the simulation never imports drawing, sound or
  windows.
- No silenced checks, no `any`, no unsafe HTML, no leftover notes.
- Every style name is used; `modern-beams-under` is put together in
  `modern-beam-lines.ts`.
- Old music decks are disconnected, the loops of films and turning ships end
  when a new one starts, and pictures of pilots are released.
- `strings-en.ts` and `strings-hr.ts` are long, but hold only texts.

## Order of work

1. C2 and C3, the rules that existed twice (done).
2. C4 to C6, small copies (done).
3. C1, in several small steps, each with all tests.
4. C7, last, because it is the tool that checks the others.
5. The parts that are still open.

## Completed changes

- v0.128.3: Q1 and the first step of C1. New: `js/modules/app/training-tools.ts`
  and `tests/unit/training-tools.test.ts`; `js/main.ts` lost 38 lines.
- v0.128.4: C2 to C4, without a change to the game. New:
  `shared/save-rights.ts`, `shared/survival-levels.ts`,
  `js/modules/world/in-play.ts` and `tests/unit/shared-rules.test.ts`.
- v0.128.6: C5 and C6, without a change to the game. New:
  `shared/durations.ts`, `js/modules/ui/dates.ts`,
  `js/modules/scenes/film-rules.ts` and `tests/unit/film-rules.test.ts`.
- v0.128.7: second step of C1. New: `js/modules/app/browser-fixtures.ts`, moved
  from `js/main.ts` word for word. The browser gate has not run on it yet.
- v0.128.8: C8. New: `server/leaderboard/test/audit-worker.test.ts`.
- v0.128.9: C9. New: `sandbox/saved-versions.ts` and `sandbox/save-file.ts`,
  words and downloads that existed twice or more. The browser gate has not run
  on it yet.
- v0.128.10: third step of C1. New: `js/modules/app/run-starter.ts` and
  `tests/unit/run-starter.test.ts`.
- v0.128.14: C11 and the last step of C1. New: `js/modules/app/own-standing.ts`,
  `js/modules/ui/mute-buttons.ts` and `tests/unit/own-standing.test.ts`.
