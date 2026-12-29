# Audit 2: Looks and Screens

Final audit before version 1.0, [plan](../implementation-plan.md) section 8.
Started on 2026-12-29 on v0.128.10. **Status: windows measured, the first ones
looked at. The game itself, its effects and most windows with real content are
still open.**

## What was checked

- Measured in Chrome: all 27 windows of `index.html` with every tab, in three
  styles, two languages and seven sizes (667 x 375, 844 x 390, 1024 x 768, 1280
  x 800, 1366 x 768, 1920 x 1080, 2560 x 1440). Looked for cut text, side
  scrolling, parts off the screen, buttons under 24 px or over each other, text
  under 8 px, missing pictures, errors of the page.
- The windows were opened by the script, so parts the game fills in later
  (lists, tables, the ship in the hangar) were empty.
- Looked at, at 844 x 390 in English: start screen, report and install window in
  three styles, a later survey in Retro and Futuristic, the page without a
  connection. Contents were made up. The install window lacked the part that
  belongs to a real phone.
- Pictures the game never loads: see audit 1.

## Found

- [x] **V1. Words cut off in three select boxes of Retro.** The kind of a
      report, the list of surveys and the rank of a player were too narrow for
      10 choices in English and 8 in Croatian. Fixed in v0.128.11 (`holo.css`).
      The browser gate now measures every choice (`cutChoices`).
- [x] **V2. The mark of a select box was a thin line, not an arrow.** It was
      part of the approved windows (v0.85.0), but did not say that a list opens.
      The owner chose an arrow on 2026-12-29. Built in v0.128.12.

Suspected and cleared:

- Buttons of the start screen that seemed to overlap: they are tilted, so only
  their straight outlines cross.
- An overlap in the hangar at 667 x 375: not there in the picture taken after
  the window had settled.

## Still open

- [ ] Beta team, "End the test", reward of a mini boss, "Ship level" on a phone,
      each with real content
- [ ] The longest windows with real content: profile, staff tools, scores,
      hangar
- [ ] The game: ships, enemies, bosses, shots, effects and HUD in three styles
- [ ] Contrast, turn notice upright
