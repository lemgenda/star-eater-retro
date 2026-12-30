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
- The four sandbox pages at 1366 x 900 and 844 x 390: every group in a picture,
  sizes, contrast. All 84 settings of the workbench worked by a script: each one
  answers, 13 buttons do too, no page error.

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
- [x] **V7. The sandbox looks like four programs.** Four pages with four
      stylesheets, six heights of buttons (17 to 48 px), text sizes
      from 10 px and only one page that links to all the others. The difficulty
      and sound pages have no way back. Since v0.128.19 all four share
      `sandbox/sandbox.css`; since v0.133.0 one round menu leads to every part.
- [x] **V8. Workbench: groups by history, not by task.** Eleven groups. "Ship,
      Colours & Flight" mixes looks and physics, "Showcase & Bots" holds 23
      controls and the links to the other pages, the 15 upgrades stand at the
      very end. Two groups are open at the start, later only one can be. "Reset
      above" points to another group. Now six tabs: Ship, Upgrades, Flight, Parts,
      Test, Save (v0.128.19).
- [x] **V9. Controls without effect stay on show.** The source of the shield and
      the settings of the ship sheet work in Futuristic only; rank, score, lives
      and mission only while the HUD is on, and lives only in the campaign.
      Now such rows are there only while they do something (v0.128.19).
- [x] **V10. Start points do not follow the style.** The list "Mount geometry
      style" stands apart from "Visual Style", so the ship can fire from the
      points of another style. No harm today: all three have the same points.
      The list is gone; the sliders follow the style on show (v0.128.19).
- [x] **V11. Small faults of the workbench.** Score, lives and stars show no
      number; the 24 settings of bots, obstacles and HUD are forgotten when the
      page loads again; 74 of 123 controls are lower than 24 px; white on blue
      has too little contrast on the main button; lists show inner names
      (`rammer.teal`); questions open windows of the browser. All corrected in
      v0.128.19.
- [x] **V12. Windows had to be scrolled on phones.** With a full account 13
      pages at 667 x 375 were higher than their window, the feedback list almost
      five times, and the tabs of High scores and Staff tools did not fit
      either. The owner wants cards to swipe instead. Fixed in v0.128.18: such
      pages turn cards, a finger turns cards, lists and tabs, and all tabs fit.
      Manual, legal pages and specification still scroll, as documents do.
- [x] **V13. Test ship bar overlapped the hangar card on a small phone.** At
      667 x 375 in all three styles, `#test-ship` stayed centered at the top of
      `#bay-window` and covered `#bay-card-previous` on the open `#bay-bubble`.
      Fixed in v0.134.1 (`placeBubble` in `js/modules/ui/hangar-bubble.ts`
      shifts `#test-ship` clear of the open bubble and pushes the bubble down if
      still narrow). Colour swatch labels also tightened to 11 px with 2 px
      inline padding in `css/components/hangar-bay-drawn.css`. Verified in
      Playwright across all three styles in EN and HR at 667 x 375 (76/76
      checks, screenshots inspected).

## Second pass with true style contexts (v0.134.1)

Re-checked on 2026-12-30 with fresh per-style browser contexts (`retro`,
`modern`, `futuristic`) and touch contexts for phone sizes (`667 x 375`,
`844 x 390`). Confirmed: crisp pixelated Retro canvas, flat solid Modern SVG
objects with zero HUD gradients and no non-background WebP images, Futuristic
WebP sprites and metal HUD frames, clean boss phase-2 transition and dialog
animation settlement, all four playable modes (Campaign, Survival, Santa
Adventure dialog and LemNet pre-round strategy card) across the seven audit
sizes (`667 x 375` to `2560 x 1440`), mini-boss reward notice card, `#test-ship`
on phones, and the hangar with real progression content at `1440 x 900`.

Suspected and cleared:

- Buttons of the start screen that seemed to overlap: they are tilted, so only
  their straight outlines cross.
- Level pages that "crashed" in the script: its own time limit had closed Chrome.
- An overlap in the hangar at 667 x 375: not there in the picture taken after
  the window had settled.
