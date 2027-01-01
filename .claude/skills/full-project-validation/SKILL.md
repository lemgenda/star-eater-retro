---
name: full-project-validation
description: >
  Runs and interprets the complete Star Eater Retro quality battery: audit,
  types, lint, unused code, styles, HTML, tests with accessibility checks,
  coverage, Markdown, build, W3C validation and the browser gate. Use it
  before a release or a pull request, after a dependency or tool-chain
  change, when asked to audit, validate or check the whole project, and
  whenever a CI run of full-validation.yml fails.
---

# Full Project Validation

One command runs every automated gate, in order, and stops at the first
failure:

```sh
npm run validate:all
```

CI runs the same script through `.github/workflows/full-validation.yml`
(on every push and pull request via `ci.yml`, weekly, and on demand), so
a local pass predicts a CI pass. The rule that makes this binding is
`.claude/rules/validation.md`.

## 1. Prerequisites

- Node 22.18 or later (`scripts/*.ts` run directly) and `npm ci`.
- Java 11 or later for the W3C checker (`vnu-jar`).
- A Playwright Chromium for the browser gate:
  `npx playwright install chromium` (skip where one is preinstalled; the
  `playwright` version in `package.json` must match it).

## 2. The Gates

Run a single gate with its script while fixing; finish with
`validate:all`.

| Order | Script | Catches |
| --- | --- | --- |
| 1 | `npm audit` | Known vulnerabilities in dependencies |
| 2 | `npm run typecheck` | Type errors in game, Worker, tests, scripts |
| 3 | `npm run lint` | ESLint strict type-checked rules, zero warnings |
| 4 | `npm run lint:unused` | knip: unused files, exports, dependencies |
| 5 | `npm run lint:css` | stylelint, zero warnings |
| 6 | `npm run validate:html` | html-validate on every source page |
| 7 | `npm run test` | Vitest, see Section 3 |
| 8 | `npm run test:coverage` | Line coverage below 80 % |
| 9 | `npm run lint:md` | markdownlint on README, docs, agent files |
| 10 | `npm run build` | Typecheck and the Vite build |
| 11 | `npm run validate:w3c` | W3C Nu checker on built pages and CSS |
| 12 | `npm run validate:browser` | Runtime errors, broken links, axe |

Gates 2 to 7 are `npm run check`, the quick loop while coding.

## 3. What the Test Suite Covers

Beyond unit and integration tests of the game and the Worker:

- `tests/unit/text-hygiene.test.ts`: no emoji, mojibake, control
  character, byte order mark, CRLF, raw combining mark or non-NFC text in
  any tracked text file (`CLAUDE.md` bans emojis everywhere).
- `tests/dom/a11y.test.ts`: axe-core (WCAG 2.2 A and AA plus best
  practices) on every document page and on the game with every dialog
  open, in English and Croatian. Colour contrast is left to the browser
  gate, since jsdom has no layout.
- `tests/integration/simulation.test.ts`: fairness invariants F1 to F11
  (`docs/game-design-spec.md`, section 15).
- `tests/dom/structured-data.test.ts`: the schema.org microdata of every
  indexable page.
- `tests/unit/site-meta.test.ts`: absolute canonical, `hreflang`,
  Open Graph URLs and the sitemap (`tooling/site-meta.ts`).

## 4. W3C and Browser Gates

- `scripts/validate-w3c.ts` serves `dist/` with `vite preview` and checks
  every page over HTTP with `--Werror`, so warnings fail too; over
  `file:` the CSP's `'self'` never matches and every resource would be
  reported. Inline scripts, even JSON-LD data blocks, are reported against
  `script-src 'self'` whatever their hash, so the pages carry none:
  structured data is microdata (`tests/dom/structured-data.test.ts`).
- `scripts/validate-browser.ts` loads every built page in Chromium and fails on
  any console error or warning, page error, failed request, HTTP error or broken
  same-site link (`<a>` and `<link>`). It plays the game in both languages
  (intro dialogs, a run, pause, quit), checks the start screen in each style and
  shape of window (`scripts/start-screen.ts`), every page of each window
  (`scripts/holo-windows.ts`) and the cut scenes in each style
  (`scripts/cut-scenes.ts`; the other checks switch them off with
  `?cutscenes=off`), and runs axe with colour contrast on each page and dialog.
  Its parts lie in `scripts/gate/`, one file per subject. axe runs in a context
  that bypasses the page's CSP; the runtime checks run with the CSP on.
- Vite runs as a multi-page app (`appType: 'mpa'`), so a missing file is
  a 404 rather than `index.html`; keep it that way or link checks pass
  falsely.

## 5. Checks a Script Cannot Make

Do these by hand before a release and note the result in the changelog:

- Keyboard only: reach and operate every control, see the focus ring,
  and get focus back after each dialog closes.
- A screen reader (NVDA or VoiceOver): the live region announces level,
  boss, life and power-up events; dialogs read their headings.
- A phone and a tablet: touch controls, no window that scrolls on a
  sideways phone, layout at 320 px width, zoom to
  200 %.
- Reduced motion is opt-in and off by default; motion is part of the
  game. Check that turning it on calms motion and that leaving it off
  changes nothing. Never make the game follow `prefers-reduced-motion`.

## 6. When a Gate Fails

1. Read the first failure only; later gates did not run.
2. Reproduce it with the single gate's script.
3. Fix the root cause (`.claude/rules/error-handling.md`): never add a
   suppression comment, relax a config, lower the coverage threshold,
   filter a checker's messages or skip a test.
4. A bug fix gets a regression test that fails before the fix, and a
   `[PATHOLOGY-NEW]` changelog entry (`changelog-architect` skill).
5. Run `npm run validate:all` again from the start.

A checker that is provably wrong (a false positive) is not silenced: change
the code so the checker has nothing to report, or record the limit as a
`[BOUNDARY]` changelog entry with the measurement and leave the gate red
until the owner decides.

## 7. Known Boundaries

- The level 75 boss is played by the planning bot
  (`tests/helpers/planner-bot.ts`, about 15 s a seed), the other bosses and
  levels by the scripted bot. Improve a bot that fails a fair level; never
  weaken the level.
- `robots.txt` is not built: the site lives in a subfolder on both hosts,
  and crawlers read `robots.txt` only at a host root.
- Canonical, `hreflang`, `og:url` and the sitemap are absolute only when
  the build has `VITE_SITE_URL` (`docs/hosting-lemgenda.md`).
