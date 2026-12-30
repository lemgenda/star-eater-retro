---
paths:
  - "**/*.html"
  - "css/**"
  - "js/**"
  - "tooling/**"
  - "sandbox/**"
---

# Star Eater Retro Frontend Profile

How the shared `web-frontend`, `seo`, `wcag-aa`, and `wcag-aaa` skills
map onto this repository. A "known gap" is a place where the project does
not yet meet a rule: close it when you touch that area, and do not copy
the gap into new pages.

## Web Frontend

How this skill maps onto this repository. Where the profile and a generic
section below differ, the profile describes the project; a "known gap" is
a place where the project does not yet meet the rule and must be closed,
not copied.

- **Language and build.** Sources are TypeScript (`.ts`), bundled by Vite.
  Read `js/above-the-fold.js` and `js/main.js` below as
  `js/above-the-fold.ts` (boot, intro dialog, crash reporter) and
  `js/main.ts` (lazy-loaded orchestrator). Vite resolves imports, so there
  is no import map (Section 3.1). "ES2026" means the newest syntax the
  pinned `typescript` and the `target` in `tsconfig.json` accept.
- **Pages.** `index.html` (the game), `manual.html`, `legal.html` and
  `src/docs/game-spec.html`, each with a Croatian `-hr` twin; all are Vite
  inputs through `PAGES` in `tooling/pages.ts`. The game draws on a
  `<canvas>`; the HUD, dialogs and touch controls are HTML.
- **Folders** follow Section 2: `css/components/<component>.css`,
  `js/modules/<area>/<module>.ts`, `assets/{fonts,images,audio}`. There is
  no `video/` and no gallery.
- **Fonts.** The pixel face Press Start 2P (OFL, licence in
  `assets/fonts/`): latin and latin-ext WOFF2 subsets, a TTF fallback, and
  the metric-matched `Press Start 2P Fallback`, all in
  `css/above-the-fold.css`. The Modern and Futuristic styles use Exo 2
  (OFL, latin and latin-ext WOFF2, weights 400 and 700) from
  `css/components/font-exo-2.css`. Pages take the face from
  `--font-ui`; the readable-font setting swaps dialog text to the system
  face in `--font-readable`.
- **Icons.** Font Awesome Free SVGs (an Iconify-catalogued set), stored in
  `assets/images/branding/hud-*.svg`.
- **Audio.** No sound files: effects are computed from the recipes of
  `data/sounds.json` by `js/modules/audio/sfx/chip-synth.ts`, and music is
  synthesised at run time.
- **Not used here:** video (Section 8.4), galleries, LaTeX on the site
  (Section 10), frameworks. Apply those sections only if they are added.
- **Logging.** Shipped code never calls `console` except through the
  structured logger (`js/modules/core/logger.ts`).
- **Gates.** `npm run validate:all` runs the validators of Section 14:
  tsc, ESLint, knip, stylelint, html-validate, Vitest with axe and a text
  hygiene scan, coverage, the build, the W3C Nu checker on every built
  page and stylesheet, and a Chromium run for runtime errors and broken
  links (`full-project-validation` skill).

Known gaps against this skill:

- HUD icons and the logo are `<img src="....svg">` files, not inline SVG
  or a sprite (Section 8.3).
- `assets/images/branding/logo.svg` has no dark-mode variant and no
  `currentColor` fallback (Section 8.2).

## SEO

How this skill maps onto this repository. A "known gap" is a place where
the project does not yet meet a rule: close it when you touch that area,
and do not copy the gap into new pages.

- **Pages and intent.** `index.html` is the game (one URL; English and
  Croatian switch at run time through `setLocale`, which also sets
  `html[lang]`). `manual.html`, `src/docs/game-spec.html` and their `-hr`
  twins are static, crawlable documents and carry `hreflang` alternates.
  `legal.html` and `legal-hr.html` are `noindex` on purpose.
- **Hosting.** The same build is served from a subfolder on GitHub Pages
  and on the cPanel host (`docs/hosting-lemgenda.md`). Vite builds with
  `base: './'`, so every URL in the source is relative; an absolute URL a
  rule needs (canonical, `hreflang`, `og:image`, sitemap entries) must be
  produced at build time from a configured origin, never typed into a
  page (`.claude/rules/path-governance.md`).
- **Head.** Each page has a unique `<title>` and meta description, a
  `Content-Security-Policy` meta tag (keep it intact; `__CONNECT_SRC__` is
  filled at build time), Open Graph tags and the favicon set.
- **Content.** The game itself is a canvas; the indexable text is the
  manual and the specification. Facts in them must match `data/*.json`
  and `docs/game-design-spec.md` (`.claude/rules/documentation-sync.md`).
- **Status codes and redirects** belong to the hosts, not to this
  repository, except `deploy/` files for cPanel.

- **Build-time metadata.** `tooling/site-meta.ts` reads `VITE_SITE_URL`
  (the deploy workflows pass the `SITE_URL` repository variable). With it,
  the build makes `canonical`, `hreflang` (with `x-default` on the English
  page), `og:image` and `og:url` absolute and writes `sitemap.xml` of
  every page without `noindex`. Without it the links stay relative and no
  sitemap is built. `tests/unit/site-meta.test.ts` covers it.
- **Title.** The game page title is localised (`page.title` string key).

Limits against this skill, by design:

- `robots.txt` (Section 2) is not part of this build: both hosts serve
  the site from a subfolder, and crawlers read `robots.txt` only at a host
  root. The owner adds the `Sitemap:` line to the main site's
  `robots.txt` (`docs/hosting-lemgenda.md`).
- Structured data (Section 4) is schema.org microdata on the pages' own
  elements, not JSON-LD: the CSP allows `script-src 'self'` only and the
  W3C checker reports every inline script, data blocks included.
  `index.html` is a `VideoGame`; the manual and specification pages are
  `TechArticle`s. `tests/dom/structured-data.test.ts` covers them.

## WCAG 2.2 AA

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

## WCAG 2.2 AAA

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
  2.3.1); with reduced motion on, `flashAlpha` in `render/renderer.ts`
  softens it from 55 % to 15 % opacity (2.3.3). Reduced motion stays
  opt-in: never force it or follow the system preference.
- **Documents** (`manual`, `src/docs/game-spec`, `legal`, EN and HR) can
  meet AAA text rules: keep their reading level plain, give section
  headings to every topic, and keep the table of contents in
  `nav.toc-sidebar` (2.4.8, 2.4.10).
- **Accounts.** Sign-in is a username and a password with no cognitive
  test (3.3.8, 3.3.9); new passwords are checked against a breach list.
  Keep paste and password managers working on those fields.
