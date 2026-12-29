# Audit 2: Looks and Screens

Final audit before version 1.0, [plan](../implementation-plan.md) section 8.
Started on 2026-12-29 on v0.128.10. What is done and what is
open stands only in the [checklist](checklist.md).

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
- With long content (names of twelve letters, scores of nine digits, texts of
  four lines): every page of Profile, High scores and Staff tools, at 667 x 375
  in Croatian in three styles and at 1280 x 720 in English in Modern and
  Futuristic. No colour contrast below the limit.
- The game at 1280 x 720 in three styles: a scene with one of everything, the
  levels 5, 11, 15, 30, 45 and 60. The right column at seven sizes.
- The turn notice at 390 x 844 in three styles, with contrast.

## Found

- [x] **V1. Words cut off in three select boxes of Retro.** The kind of a
      report, the list of surveys and the rank of a player were too narrow for
      10 choices in English and 8 in Croatian. Fixed in v0.128.11 (`holo.css`).
      The browser gate now measures every choice (`cutChoices`).
- [x] **V2. The mark of a select box was a thin line, not an arrow.** It was
      part of the approved windows (v0.85.0), but did not say that a list opens.
      The owner chose an arrow on 2026-12-29. Built in v0.128.12.

- [x] **V3. Long content.** The name "Ships in Survival" stood with one letter
      under the other; a list kept its old rows under an error; a chosen tab
      stayed half out of sight; numbers had no separators. Fixed in v0.128.15.
- [x] **V4. The gauges beside the field stood 70 px too high** in a window of
      640 px or more, since the music display came: the radar lay on the best
      score in Modern and Retro. Fixed in v0.128.16.
- [x] **V5. The name of the record holder left the screen in Retro** with twelve
      letters, and the best score of Modern had lost its plate. Fixed in
      v0.128.16. The browser gate now has such a holder and finds parts that
      cover each other.
- [x] **V6. "Play sideways" could not be read in Futuristic:** dark words on a
      dark plate, contrast 1.53. The button "Continue" for untested devices had
      the same fault. Fixed in v0.128.16; the gate checks both notices.

Suspected and cleared:

- Buttons of the start screen that seemed to overlap: they are tilted, so only
  their straight outlines cross.
- Level pages that "crashed" in the script: its own time limit had closed Chrome.
- An overlap in the hangar at 667 x 375: not there in the picture taken after
  the window had settled.
