---
name: wcag-aa
description: >
  Enforces WCAG 2.2 Level AA accessibility standards for web pages created or
  modified by AI. This skill should be used alongside the SEO skill whenever
  generating or modifying frontend code, forms, navigation, or visual designs
  to guarantee baseline A and AA conformance.
---

# WCAG 2.2 Level AA Accessibility Rules for AI-Built Websites

## Project Profile: Star Eater Retro

How this skill maps onto this repository. A "known gap" is a place where
the project does not yet meet a rule: close it when you touch that area,
and do not copy the gap into new pages.

- **What is in scope.** The HTML around the game: skip link, HUD, every
  `<dialog>` (intro, pause, settings, scores, accounts, run end, fatal
  error), touch controls, and the documents (`manual`, `legal`,
  `src/docs/game-spec`, each in English and Croatian). The canvas is the
  game itself; its state reaches assistive technology through the
  `#announcer` live region (`aria-live="polite"`) and the `role="status"`
  lines in the dialogs, so new game events a player must know about are
  announced there.
- **Language.** `html[lang]` follows the chosen locale (set in
  `js/above-the-fold.ts` and `app/settings-presenter.ts`); every string
  exists in `strings-en.ts` and `strings-hr.ts`
  (`.claude/rules/localisation.md`). Inline text in the other language
  carries its own `lang`.
- **Timing and motion (2.2.1, 2.2.2).** The game pauses anywhere, pauses
  itself when the window loses focus or is hidden, and offers an assist
  mode; settings also offer reduced motion, a readable font and turning
  off the control inversion of the warp effect.
- **Keyboard (2.1.1, 2.1.4).** Two rebindable key sets (defaults and
  actions in `persistence/settings.ts`), gamepad and touch input, and a
  setting that turns single-key shortcuts off.
- **Colour.** Contrast of the ship colours is tested in
  `tests/unit/ship-colours.test.ts`; extend that kind of test rather than
  checking by eye.
- **Motion is part of the game.** Reduced motion is an opt-in setting,
  off by default, and the game deliberately does not follow
  `prefers-reduced-motion` (only `css/docs.css` does): animation is core
  to the feel of an arcade game, and the setting gives players the choice.
  Do not force motion off or tie it to the system preference.
- **Orientation (1.3.4).** On phones and tablets a run goes fullscreen
  and locks landscape (`app/landscape-play.ts`); menus and documents
  never lock, and the `landscapeLock` setting turns the lock off for
  players who need portrait. Keep that setting. The compact play layout
  hides HUD labels visually only: they stay in the accessibility tree.
- **Label in name (2.5.3).** Visible text starts every accessible name;
  key-binding buttons use `settings.rebindSlot`, which begins with the key.
- **Checks.** `tests/dom/a11y.test.ts` runs axe-core (WCAG 2.2 A and AA)
  on every page and on the game with every dialog open, in both languages;
  `npm run validate:browser` repeats it in Chromium with colour contrast
  and while playing and paused (`full-project-validation` skill). Keyboard
  and screen-reader checks are still made by hand.

When creating or modifying a web page, apply these rules from the first version
onward. The target is **WCAG 2.2 Level AA**: satisfy all applicable and testable
Level A and AA success criteria, not only the items listed here. If a rule is
not applicable to a specific project, document the reason and check whether WCAG
permits an exception. Never declare a criterion non-applicable on your own.

WCAG 2.2 added 6 new A/AA criteria and 3 new AAA criteria and removed 4.1.1
Parsing. This skill covers the A and AA criteria, including the six new A/AA
criteria: 2.4.11 Focus Not Obscured (Minimum, AA), 2.5.7 Dragging Movements
(AA), 2.5.8 Target Size (Minimum, AA), 3.2.6 Consistent Help (A), 3.3.7
Redundant Entry (A), and 3.3.8 Accessible Authentication (Minimum, AA).

## 1. Semantic HTML and Content Structure

- Use semantic HTML elements for their intended purpose: `header`, `nav`,
`main`, `footer`, `article`, `section`, `button`, `a`, `form`, `label`,
`fieldset`, and `legend`.
- Every page has a meaningful, unique `<title>` describing the page topic or
purpose (2.4.2, A).
- Define the primary language of the document with a correct `lang` attribute,
e.g., `<html lang="en">` (3.1.1, A).
- Mark language changes within content with the appropriate `lang` attribute
when needed (3.1.2, AA).
- Headings are real HTML heading elements, hierarchical, and do not skip levels
for visual styling (1.3.1, A; 2.4.6, AA).
- Use one clear main page heading and subheadings that describe content
sections. WCAG does not require exactly one `<h1>`; the one-`<h1>` convention
can remain a project-level SEO choice.
- Lists, tables, navigation, form labels, and groupings must be semantically
marked so relationships are available to assistive technologies (1.3.1, A).
- DOM order and reading order must preserve content meaning regardless of visual
layout (1.3.2, A).
- Instructions must not rely solely on shape, color, position, size, or sound;
use text labels as well (1.3.3, A).
- Do not simulate buttons or links with generic `div` or `span` elements.

## 2. Images, Icons, and Other Non-Text Content

- Every informative image has a meaningful `alt` that conveys its purpose or
relevant information (1.1.1, A).
- Decorative images have `alt=""` or are implemented so assistive technology can
ignore them.
- An image that is the only content of a link or button must have an accessible
name that describes the destination or action.
- Do not repeat surrounding text in `alt` without reason; do not use file names,
keywords, or generic descriptions such as "image".
- Complex charts, diagrams, and infographics must be accompanied by a text
explanation or a table presenting the key data.
- Icons that convey meaning have an accessible name; purely decorative icons are
hidden from assistive technologies.
- CAPTCHA must have a text description of its purpose and alternative ways to
complete the task for different sensory needs (1.1.1, A).

## 3. Audio, Video, and Animated Content

- For pre-recorded audio without video, provide a text transcript; for pre-
recorded video without audio, provide a text or audio alternative (1.2.1, A).
- For pre-recorded video with audio, provide synchronized captions (1.2.2, A).
- For pre-recorded video, provide audio description of visual information when
it is needed for understanding (1.2.3, A; 1.2.5, AA).
- For live streams with audio, provide synchronized captions (1.2.4, AA).
- The media player must be keyboard-operable, have clearly labeled controls, and
must not automatically play audio for more than 3 seconds without a pause/stop
mechanism or independent volume control (1.4.2, A).
- Moving content that starts automatically, lasts more than five seconds, and is
presented in parallel with other content must have a pause, stop, or hide
mechanism, except where essential (2.2.2, A).
- Avoid flashing above the permitted thresholds (2.3.1, A).

## 4. Contrast, Color, and Visual Presentation

- Normal text and images of text have a contrast ratio of at least **4.5:1**
against the background (1.4.3, AA).
- Large text (at least 18 pt or 14 pt bold, per WCAG definition) has a contrast
ratio of at least **3:1** (1.4.3, AA).
- User interface components, control states, and important graphical objects
needed for understanding have a contrast ratio of at least **3:1** against
adjacent colors (1.4.11, AA).
- Color is never the only way to convey information, status, errors, or
selection (1.4.1, A).
- Text can be resized up to 200% without loss of content or functionality
(1.4.4, AA).
- Content at a width equivalent to 320 CSS px can be displayed without
horizontal scrolling in two dimensions, except for content where a two-
dimensional layout is essential (1.4.10, AA).
- Text content supports user spacing settings: line height 1.5x, paragraph
spacing 2x the font size, letter spacing 0.12x, and word spacing 0.16x without
loss of content or functionality (1.4.12, AA).
- Content that appears on hover or focus can be dismissed, the pointer can move
over it, and it remains visible until the user removes hover/focus or dismisses
it, subject to criterion exceptions (1.4.13, AA).
- Do not use images of text except where essential or customizable (1.4.5, AA).

## 5. Keyboard, Focus, and Navigation

- All functionality is available from a keyboard without time limits on
individual keystrokes (2.1.1, A).
- The user must not become trapped in a component or dialog; focus can be moved
away from any element using the keyboard (2.1.2, A).
- If single-character shortcuts are used, the user can turn them off, remap
them, or restrict them to the focused component (2.1.4, A).
- Focus order follows a logical reading and operation order (2.4.3, A).
- Keyboard focus is always visually visible (2.4.7, AA); never remove `outline`
without an accessible replacement.
- **Focus is not entirely hidden.** When a component receives keyboard focus, it
must not be completely obscured by sticky headers, footers, cookie banners, or
other author content (2.4.11, AA — new in WCAG 2.2).
- Provide a mechanism to skip repeated blocks, e.g., "Skip to main content"
(2.4.1, A).
- Every link has a purpose understandable from the link text or programmatically
determined context (2.4.4, A).
- Provide more than one way to locate a page within the site, e.g., navigation,
search, or a sitemap, except for process steps (2.4.5, AA).
- Headings and labels clearly describe the topic or purpose (2.4.6, AA).
- Navigation repeated on multiple pages appears in a consistent order;
components with the same function have consistent identification (3.2.3 and
3.2.4, AA).
- **Interactive targets are at least 24 × 24 CSS px**, or one of the WCAG
exceptions applies (spacing, inline, user-agent control, essential, or
equivalent) (2.5.8, AA — new in WCAG 2.2).
- **Dragging movements have a single-pointer alternative** that does not require
dragging, except where dragging is essential (2.5.7, AA — new in WCAG 2.2).
- Functionality that uses complex pointer gestures has a simpler alternative
(2.5.1, A); actions do not trigger on the `down-event` without the ability to
cancel or undo (2.5.2, A).
- Visible text in a control is included in its programmatically determined name
(2.5.3, A).
- Functionality does not rely solely on device motion; provide an alternative
and a way to disable motion activation (2.5.4, A).

## 6. Forms, Controls, and Errors

- Every field has a visible and programmatically associated label (`label`/`for`
or equivalent) (1.3.1, A; 3.3.2, A).
- Instructions, required fields, and input formats are stated before submission
when needed.
- The purpose of common personal data fields can be programmatically determined
using appropriate `autocomplete` values (1.3.5, AA).
- Errors are clearly identified in text and associated with the relevant field;
do not rely on color alone (3.3.1, A).
- When the correction method is known, suggest a specific correction to the user
(3.3.3, AA).
- **Information the user already entered in the same process is auto-populated
or available to select**, rather than required to be entered again, except for
permitted exceptions (3.3.7, A — new in WCAG 2.2).
- Before submitting legally or financially binding data, a transaction, or
deleting data, the user can confirm, correct, or cancel the action (3.3.4, AA).
- Changing a control value must not unexpectedly change context without prior
notice (3.2.2, A).
- **Help mechanisms that repeat across pages appear in the same relative order**
each time (3.2.6, A — new in WCAG 2.2).
- After form submission, status messages (success, error, result count) must be
programmatically available to assistive technologies without requiring focus
movement (4.1.3, AA).
- Controls have a correct programmatically determined name, role, and state; use
native HTML controls wherever possible (4.1.2, A).
- **Authentication does not require a cognitive function test** (such as
remembering a password or transcribing a code) unless an alternative, a
mechanism to help, object recognition, or personal content is provided (3.3.8,
AA — new in WCAG 2.2). Support copy/paste and password managers.

## 7. Time, Motion, and Content Changes

- Time limits can be turned off, adjusted, or extended, except for WCAG
criterion exceptions (2.2.1, A).
- Automatically updating or moving content can be paused, stopped, or hidden
where the criterion requires it (2.2.2, A).
- Do not trigger automatic context changes on focus or input (3.2.1, A; 3.2.2,
A).
- Animations triggered by interaction can be disabled, except when essential for
functionality or information (2.3.3, AAA — additional AAA goal, not an AA
requirement).
- Do not use content that flashes more than three times per second, except
within permitted thresholds (2.3.1, A).

## 8. Responsive Behavior and Mobile Devices

- The page works in both portrait and landscape orientation, unless a specific
orientation is essential (1.3.4, AA).
- When text is enlarged, spacing is changed, or reflow occurs, content and
functionality must not disappear.
- Navigation, menus, dialogs, filters, galleries, and shopping carts work with
keyboard, touch, and screen readers.
- Touch targets meet 2.5.8; spacing between small controls accounts for
exceptions and the actual risk of accidental activation.
- Test narrow viewports, zoom, the virtual keyboard, and device orientation.

## 9. Technical Robustness and Compatibility

- Use valid, well-structured HTML and avoid duplicate IDs, incorrect nesting,
and incorrect ARIA patterns.
- Every interactive component exposes a correct name, role, value, and state to
assistive technologies (4.1.2, A).
- Publish status messages semantically, e.g., using an appropriate live region,
without unnecessary focus movement (4.1.3, AA).
- Add ARIA only when native HTML does not provide the required semantics; ARIA
must not contradict visible state.
- Test at least the browser and assistive technology combinations relevant to
the target audience.

## 10. SEO and Accessibility — Shared Rules

- Key text, headings, navigation, prices, specifications, opening hours, and
contact details must be real text in the DOM, not text inside an image.
- Links have descriptive names that explain the destination; avoid vague names
such as "click here".
- Headings and labels describe the actual content; do not insert keywords that
reduce clarity.
- `alt` text describes the function or information of an image; it is not a
place to stuff SEO keywords.
- Structured data must match visible content and does not replace accessible
HTML structure.
- Ensure key content can be read without executing JavaScript where feasible;
dynamically injected content must still be published and updated accessibly.

## 11. Automated and Manual Pre-Publish Checks

On the live site (not just in preview), verify:

- [ ] Every page has a `<title>`, correct `lang`, semantic regions, and a
meaningful heading order.
- [ ] All informative images have appropriate `alt`; decorative images are
ignored.
- [ ] Contrast: normal text ≥ 4.5:1; large text ≥ 3:1; controls/graphics ≥ 3:1.
- [ ] Text resizing to 200%, reflow at 320 CSS px, and text spacing do not cause
loss of content or functionality.
- [ ] All functionality works with keyboard alone; no focus traps; focus is
visible and not obscured (2.4.11).
- [ ] Skip-to-main-content works; links and controls have understandable names.
- [ ] Forms have labels, instructions, text errors, and accessible status
messages.
- [ ] Video/audio has the required captions, transcripts, and audio
descriptions.
- [ ] Orientation, touch targets (2.5.8), dragging alternatives (2.5.7), and
gestures meet relevant criteria.
- [ ] No unexpected context changes, inaccessible time limits, or dangerous
flashing.
- [ ] Screen reader and real browser scenarios have been tested, not just
automated scanners.
- [ ] All templates and key processes have been tested: navigation, search,
filters, login, cart, checkout, forms, and dialogs.
- [ ] WCAG testing covers whole pages, all responsive views, and complete
processes including checkout.
- [ ] Criteria, test methods, browsers/AT, URLs, results, and known limitations
are documented.

Automated tools can detect some issues (e.g., missing `alt`, incorrect names,
some contrast failures) but cannot prove WCAG AA conformance. A combination of
automated testing, manual review, and assistive technology testing is required.

## 12. Post-Publish

- Repeat checks on the production domain after each deploy.
- After changing a shared component, check all templates and pages that use it.
- Include accessibility tests in CI, but do not treat an automated tool pass as
proof of conformance.
- Maintain a defect register with the WCAG criterion, URL, reproduction steps,
severity, and status.
- If publishing a conformance statement, state the WCAG version (2.2), level
(AA), date, and exact scope of pages; do not claim AA without verifying all
criteria and conformance requirements.

## 13. Reference WCAG 2.2 Criteria

This skill targets all Level A and AA criteria in WCAG 2.2, including the six
new A/AA criteria added in 2.2. 4.1.1 Parsing was removed in WCAG 2.2 and must
not be cited as a valid criterion.

Official sources:

- WCAG 2.2 Recommendation: <https://www.w3.org/TR/WCAG22/>
- WCAG 2.2 Quick Reference: <https://www.w3.org/WAI/WCAG22/quickref/>
- WCAG Overview: <https://www.w3.org/WAI/standards-guidelines/wcag/>
- WCAG 2.2 — What's New:
  <https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/>

---
Revised against W3C WCAG 2.2 Recommendation and W3C "What's New in WCAG 2.2".
Original source: Lem Treursić, based on `wcag-22-level-aa.md` and the W3C WCAG
2.2 Recommendation. These rules are an implementation checklist, not a
substitute for the normative WCAG text.
