# Audit 3: Sound

Final audit before version 1.0, [plan](../implementation-plan.md) section 8.
Read on 2026-12-29 on v0.128.10. **Status: all code read, no error found.
Nothing was listened to in this audit**; the owner heard and approved the
sounds and the music earlier.

## What was checked

All 24 files under `js/modules/audio/`, every place that asks for a sound, and
the tests.

| Asked for                       | Found                                    |
| ------------------------------- | ---------------------------------------- |
| Theme of each screen            | Right at every change (see below)        |
| Loops without a gap             | Notes are planned on the clock of the    |
|                                 | sound card, 0.2 s ahead                  |
| Rising intensity                | Layers join at the next bar              |
| Fading, never two copies        | The old piece fades under the new one;   |
|                                 | the same piece is never started twice    |
| 20 % music, 50 % effects        | Defaults in `settings.ts`, stored        |
| 5 % in the pause                | Both volumes, less if the player set     |
|                                 | less                                     |
| First press                     | Unlocks the sound; a refused start is    |
|                                 | tried again at the next press            |
| Going-on sounds                 | Start when needed, stop when silent,     |
|                                 | also after an error and when frozen      |
| Sound of each event             | 91 effects, no two alike; every boss     |
|                                 | attack has its own                       |
| Buttons                         | One listener for the whole page, so a    |
|                                 | new button is never silent               |

Themes: `main` on the start screen, its windows and in the hangar, `slow` in the
pause, `level` or `endless` in a level, `boss.*` for the five bosses, `gameOver`
after a lost run, `victory` after the last level and with the high scores.

## Suspected and cleared

- **Events without a sound:** 14 of them. Each comes together with an event that
  has one (a gained life with the pickup), or needs none (the score).
- **Shared sounds:** a few events share a sound on purpose. The list is in
  `tests/dom/feedback-map.test.ts`, which refuses any other.
- **Hidden page:** the whole sound engine stops, so nothing goes on alone.

## Decided by the owner

- [x] **Q1. Mini bosses played only the calmest layer of the boss music.** It
      grows with the phase of a boss, and mini bosses have no phases. Decided on
      2026-12-29: it builds up as they lose their hull together. Built in
      v0.128.13.

## Still open

- Listen once on the live site after the merges (owner).
