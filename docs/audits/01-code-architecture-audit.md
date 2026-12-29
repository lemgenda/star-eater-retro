# Audit 1: Code and Architecture

Final audit before version 1.0, [plan](../implementation-plan.md) section 8.
Started on 2026-12-29 on v0.128.1. **Status: first reading done, Q1
decided and built, C2 to C6 fixed, C1 begun.**

## What was checked

- Searched, all 496 modules of the game, `shared/` and the Worker: circular
  imports, imports from the simulation into drawing, sound and windows, silenced
  checks, unsafe HTML, leftover notes, helpers with the same name.
- Searched, all stylesheets: names that no page or script mentions.
- Read: `js/main.ts`, screen loops, sound decks, pictures held in memory.
- Still open: time per frame, the Worker line by line, the sandbox, other
  double code than helpers with one name, unused files, listeners one by one.

## Findings

No error that a player would notice was found so far.

### To fix

- [ ] **C1. `js/main.ts` does too much.** 1,075 lines, nearly all in `boot`.
      The rule says it only builds services and wires them. The
      recording for the AI training (v0.128.3) and the fixtures of the browser
      gate (v0.128.7) have moved out: 905 lines are left. Next: the start of a
      run.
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
- [ ] **C7. `scripts/validate-browser.ts` has 2,546 lines.** Split by subject,
      without changing a check.

### Decided by the owner

- [x] **Q1. Recording with F8.** Any player who pressed F8 on the website started
      a hidden recording for the AI training. It grew until F8 was pressed again
      and was then saved as a file on the player's own device. This was on
      purpose (v0.76.2). Beta testers now have a recorder with a button.
      Decided on 2026-12-29: only on the development server, like F9. Built in
      v0.128.3.

### Suspected and cleared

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
