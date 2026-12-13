---
name: wcag-aaa
description: >
  Provides extended WCAG 2.2 Level AAA accessibility rules, building upon the
  mandatory A and AA foundation. This skill should be used when explicitly
  targeting maximum accessibility, implementing advanced cognitive support, or
  auditing web pages for strict AAA enhancements beyond standard compliance.
---

# WCAG 2.2 Level AAA Accessibility Rules for AI-Built Websites

## Project Profile: Star Eater Retro

The project targets WCAG 2.2 AA for every page (see the `wcag-aa` skill and
its profile) and applies AAA rules where they fit an arcade game. Read this
profile before claiming any AAA criterion.

- **Applied:** pause at any time and on losing focus (2.2.4 Interruptions,
  2.2.3 No Timing for menus and dialogs), a reduced-motion setting that
  cuts particles and stills ship animation (2.3.3), a setting that turns
  off the warp control inversion, readable font (1.4.8), single-key
  shortcuts that can be turned off, rebindable keys, and the manual linked
  from the intro dialog and the page footer (3.3.5).
- **Not achievable by design:** the run itself is timed and real-time
  (2.2.3 No Timing). Say so in an audit; do not mark it as met.
- **Flash:** the white boss-defeat flash fires once per defeat (within
  2.3.1); with reduced motion on, `flashAlpha` in `render/screen-presenter.ts`
  softens it from 55 % to 15 % opacity (2.3.3). Reduced motion stays
  opt-in: never force it or follow the system preference.
- **Documents** (`manual`, `src/docs/game-spec`, `legal`, EN and HR) can
  meet AAA text rules: keep their reading level plain, give section
  headings to every topic, and keep the table of contents in
  `nav.toc-sidebar` (2.4.8, 2.4.10).
- **Accounts.** Sign-in is a username and a password with no cognitive
  test (3.3.8, 3.3.9); new passwords are checked against a breach list.
  Keep paste and password managers working on those fields.

When creating or modifying a website targeting the highest level of
accessibility, apply these rules from the first version onward. This skill
defines **WCAG 2.2 Level AAA** as an extended goal.

**Important:** Level AAA is not a standalone set. For formal AAA conformance, a
page must satisfy all Level A, AA, and AAA criteria. W3C does not recommend
requiring AAA conformance for an entire website as a general policy because some
AAA criteria cannot be satisfied for all content. Therefore:

- Treat Level AA as the baseline conformance target.
- Implement AAA criteria where they are applicable and deliver real benefit.
- Clearly distinguish "AAA improvements" from formal "WCAG 2.2 Level AAA
conformance".
- Never claim the entire site is AAA conformant unless every A, AA, and AAA
criterion has been verified for the full scope.

WCAG 2.2 added 3 new AAA criteria: 2.4.12 Focus Not Obscured (Enhanced), 2.4.13
Focus Appearance, and 3.3.9 Accessible Authentication (Enhanced). This skill
includes those three additions alongside the pre-existing AAA criteria.

## 1. Foundation: All Level A and AA Rules

Before any AAA enhancements, fully apply the **WCAG 2.2 Level AA** skill. This
includes:

- Semantic HTML, heading structure, page language, and programmatic
relationships.
- Text alternatives for non-text content.
- Captions, transcripts, and audio descriptions at the levels required by A/AA.
- Contrast of 4.5:1 for normal text, 3:1 for large text, and 3:1 for relevant
UI/graphical elements.
- Keyboard access, visible focus, logical focus order, and skip mechanisms for
repeated blocks.
- Accessible links, forms, error messages, status messages, and authentication.
- Reflow, text spacing, orientation, minimum touch target size, and alternatives
to dragging.
- Testing of whole pages, responsive views, and complete processes.

**Do not duplicate or weaken AA rules in this skill.** AAA is an additional
layer above AA, not a replacement.

## 2. Contrast and Visual Readability — AAA

- For normal text and images of text, aim for a contrast ratio of at least
**7:1** (1.4.6, AAA).
- For large text, aim for a contrast ratio of at least **4.5:1** (1.4.6, AAA).
- Do not settle for AA minimums if the project explicitly targets AAA; check
actual colors in all states, including hover, focus, disabled, and validation.
- Offer a visual presentation that lets the user adjust foreground and
background colors, line length (maximum 80 characters or glyphs, 40 for CJK),
alignment (not fully justified), line height (at least 1.5), and paragraph
spacing (at least 2x the font size), while preserving functionality (1.4.8,
AAA).
- Ensure text information is not embedded in images; where an image of text is
unavoidable, provide an alternative that allows customization (1.4.9, AAA).
- Background audio in speech content should be absent, exclusive, or at least 20
dB quieter than speech, subject to criterion exceptions (1.4.7, AAA).
- Consider typography, line length, alignment, and visual density as part of
readability testing, not just mathematical contrast.

## 3. Alternative Media Formats — AAA

- For pre-recorded video with audio, provide sign language interpretation
(1.2.6, AAA).
- If audio description cannot fit into existing speech pauses, provide extended
audio description for pre-recorded video (1.2.7, AAA).
- For pre-recorded audio/video, provide a text media alternative containing
equivalent information (1.2.8, AAA).
- For live audio streams, provide a text alternative conveying equivalent
information (1.2.9, AAA).
- For important videos, consider captions, transcript, audio description,
extended audio description, and sign language as a coordinated package.
- Do not consider automatically generated captions sufficient without verifying
accuracy, speaker identification, and relevant sounds.

## 4. Navigation and Orientation — AAA

- Allow the user to find their location within a set of pages, e.g., via
breadcrumb navigation or another clear indicator (2.4.8, AAA).
- Where possible, provide contextual links that help the user understand related
information (2.4.9, AAA); every link must have a purpose understandable from the
link text alone, except for criterion exceptions.
- Organize content with descriptive section headings to facilitate scanning and
navigation (2.4.10, AAA).
- **No part of a focused component may be hidden by author-created content**
(2.4.12, AAA — new in WCAG 2.2; this is the enhanced version of 2.4.11).
- The focus indicator must have an area and contrast meeting the stricter
criterion: area at least equivalent to a 2 CSS px perimeter, and a color change
of at least 3:1 between the same pixel in focused and unfocused states (2.4.13,
AAA — new in WCAG 2.2).
- Remove unnecessary navigation obstacles and provide clear information about
the current location, steps, and page relationships.

## 5. Keyboard, Pointer, and Interactions — AAA

- All functionality is available from a keyboard without exception for
"essential" functionality (2.1.3, AAA).
- Ensure the user can turn off or postpone interruptions, except for emergencies
or interruptions involving safety/security (2.2.4, AAA).
- The session can continue without data loss after re-authentication, except for
permitted exceptions (2.2.5, AAA).
- Warn the user about inactivity that may cause data loss longer than 20 hours,
except for criterion exceptions (2.2.6, AAA).
- Do not use content that flashes more than three times per second; the AAA
criterion additionally requires flashes to be below the general and red
thresholds (2.3.2, AAA).
- Allow the user to disable animations triggered by interaction, unless they are
essential for functionality or information (2.3.3, AAA).
- Ensure pointer targets are at least 44 x 44 CSS px where the criterion applies
(2.5.5, AAA); WCAG exceptions and conditions remain authoritative.
- Allow the user to change or disable device-motion activation of functions,
unless motion is essential or used as a supported accessible alternative (2.5.4,
A; verify AA/AAA enhancements in context).
- Do not rely on dragging, multi-point gestures, or precise targeting; provide
alternative ways to operate.

## 6. Language, Understandability, and Cognitive Accessibility — AAA

- Provide explanations for words, phrases, or jargon used in an unusual or
restricted way, including idioms and technical terms (3.1.3, AAA).
- Expand abbreviations and acronyms on first use, except those that have become
part of the language (3.1.4, AAA).
- For content requiring a more advanced reading level, provide a supplementary
version or explanation at a level lower than upper secondary education after
removing proper names and titles (3.1.5, AAA).
- Provide pronunciation explanations when meaning could be ambiguous without
knowing the pronunciation (3.1.6, AAA).
- Use navigation and component identification consistently, and in addition to
AA requirements, provide clear explanations of unusual terms.
- For important processes, use short sentences, direct instructions, concrete
action names, clear examples, and explanations of consequences.
- Do not oversimplify content to the point of losing legal, technical, or
professional accuracy; offer a simpler explanation alongside the full version.

## 7. Predictability, Help, and Error Prevention — AAA

- Context changes occur only on an explicit user request (3.2.5, AAA).
- Help (contact, support, instructions) is available consistently in the same
location when it appears on multiple pages (3.2.6, A); for the AAA goal,
additionally provide clear, easily accessible instructions throughout the
process.
- Provide contextual help for data entry, especially in complex or financially
important forms (3.3.5, AAA).
- For all pages requiring data input, provide review, confirmation, or the
ability to undo before final submission, except for criterion exceptions (3.3.6,
AAA).
- Before submission, clearly show the user a summary of key data, the ability to
edit, and confirmation where applicable.
- For irreversible actions, explain the consequences before execution and
provide a reasonable path to return or correct.
- Do not rely on an error message alone; prevent errors with clear instructions,
formats, examples, and validation.

## 8. Login and Authentication — AAA

- Provide authentication without cognitive tests such as object recognition or
remembering/transcribing information, except for WCAG-permitted exceptions
(3.3.9, AAA — new in WCAG 2.2). The enhanced version removes the object-
recognition and personal-content exceptions that are permitted at AA under
3.3.8.
- Support copy/paste, password managers, autofill, and alternative
authentication methods.
- Do not use CAPTCHA as the sole verification method; if necessary, provide
accessible alternatives for different sensory and cognitive needs.
- Distinguish between the 3.3.8 (AA) and 3.3.9 (AAA) requirements; satisfying AA
alone does not prove AAA.

## 9. Content, SEO, and Machine Readability

- Write clear, descriptive page titles and section headings; they must match the
actual content.
- Present key information in text, logical paragraphs, lists, and tables with
proper headers.
- Explain terms, abbreviations, and technical jargon on first use or link to a
glossary.
- Describe links by destination or action, not by SEO keywords.
- Images, charts, and videos have equivalent text content; `alt` text is not for
keyword stuffing.
- Structured data must be truthful and consistent with visible content. Schema
markup is not a substitute for semantic HTML.
- Do not create hidden text, duplicates, or alternative content solely for
search engines; every alternative must serve a real accessibility need.
- Keep key content available in the initial HTML where feasible, and ensure
dynamic changes are announced to assistive technologies.

## 10. Verification and Evidence of AAA Improvements

On the live site, verify:

- [ ] All WCAG 2.2 A and AA criteria are already satisfied.
- [ ] Normal text has a contrast ratio of at least 7:1; large text at least
4.5:1.
- [ ] Customizable visual presentation per 1.4.8 is available.
- [ ] Images of text are avoided or have a customizable alternative.
- [ ] Speech content has no interfering background audio per 1.4.7.
- [ ] Videos have sign language, extended audio description, and a media
alternative where applicable.
- [ ] Live audio content has a text alternative where applicable.
- [ ] Focus is not hidden; the focus indicator meets 2.4.12 and 2.4.13.
- [ ] Navigation includes location information, and links have a clear purpose.
- [ ] Keyboard operation does not depend on exceptions for essential functions.
- [ ] The user can manage interruptions, time limits, and animations in line
with AAA criteria.
- [ ] Content explains unusual words, abbreviations, pronunciation, and complex
concepts.
- [ ] Content requiring a higher reading level has a simpler alternative or
supplementary explanation.
- [ ] Context changes require an explicit user request.
- [ ] Forms offer help, error prevention, review, and confirmation before
submission.
- [ ] Authentication does not require a cognitive test per 3.3.9.
- [ ] Manual testing has been performed with screen readers, magnification,
keyboard, mobile devices, and users with disabilities where feasible.
- [ ] Testing scope covers whole pages, all responsive views, and complete
processes.

Automated tools cannot prove AAA conformance. Assessment requires automated
tests, expert manual audit, and testing of real user scenarios.

## 11. Post-Publish

- Repeat AAA checks on the production domain after every significant deploy.
- After changing a template or shared component, check all pages that use it.
- Keep separate records of: (1) AA blocking defects, (2) AAA improvements, (3)
criteria that are not applicable with justification.
- Do not present "AAA compliant" as a marketing claim without documented
evidence for the full scope.
- If formal AAA conformance is the goal, verify all A, AA, and AAA criteria for
every page in scope and every process step.

## 12. Reference WCAG 2.2 AAA Criteria

Additional AAA criteria in WCAG 2.2, including the three new in 2.2:

- 1.2.6 Sign Language (Prerecorded)
- 1.2.7 Extended Audio Description (Prerecorded)
- 1.2.8 Media Alternative (Prerecorded)
- 1.2.9 Audio-only (Live)
- 1.4.6 Contrast (Enhanced)
- 1.4.7 Low or No Background Audio
- 1.4.8 Visual Presentation
- 1.4.9 Images of Text (No Exception)
- 2.1.3 Keyboard (No Exception)
- 2.2.3 No Timing
- 2.2.4 Interruptions
- 2.2.5 Re-authenticating
- 2.2.6 Timeouts
- 2.3.2 Three Flashes
- 2.3.3 Animation from Interactions
- 2.4.8 Location
- 2.4.9 Link Purpose (Link Only)
- 2.4.10 Section Headings
- 2.4.12 Focus Not Obscured (Enhanced) — new in 2.2
- 2.4.13 Focus Appearance — new in 2.2
- 2.5.5 Target Size (Enhanced)
- 3.1.3 Unusual Words
- 3.1.4 Abbreviations
- 3.1.5 Reading Level
- 3.1.6 Pronunciation
- 3.2.5 Change on Request
- 3.3.5 Help
- 3.3.6 Error Prevention (All)
- 3.3.9 Accessible Authentication (Enhanced) — new in 2.2

Official sources:

- WCAG 2.2 Recommendation: <https://www.w3.org/TR/WCAG22/>
- WCAG 2.2 Quick Reference: <https://www.w3.org/WAI/WCAG22/quickref/>
- WCAG Overview: <https://www.w3.org/WAI/standards-guidelines/wcag/>
- Understanding Levels of Conformance:
<https://www.w3.org/WAI/WCAG22/Understanding/conformance>

---
Revised against W3C WCAG 2.2 Recommendation and W3C "What's New in WCAG 2.2".
Original source: Lem Treursić, based on `wcag-22-level-aaa.md` and the W3C WCAG
2.2 Recommendation. This skill defines AAA enhancements; it is not a substitute
for the normative WCAG text and is not a conformance claim.
