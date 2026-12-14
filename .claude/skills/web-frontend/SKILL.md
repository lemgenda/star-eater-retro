---
name: web-frontend
description: >
  Enforces implementation-level standards for HTML, CSS, and JavaScript in any
  web page or frontend built by AI (plain HTML, Astro, Next.js, Hugo, WordPress
  themes, or any framework). Covers strict folder structure, semantic and WCAG
  2.2-compliant HTML, modular external CSS with cascade layers, ES2026 modular
  JavaScript with orchestrators, reactive vanilla UI patterns, above-the-fold
  performance, SVG logos, Iconify and inline SVG icon systems, Google Fonts
  with local TTF/OTF fallback and metric-matched synthetic fallbacks,
  multimedia format ladders (AVIF/WebP/JPEG, AV1/VP9/H.264, Opus/AAC/MP3),
  LaTeX formulas, link and media integrity, and zero-error W3C validation. Use
  alongside the seo, wcag-aa, and wcag-aaa skills whenever generating or
  modifying frontend code, stylesheets, scripts, or build configuration.
---

# Web Frontend Standards (HTML / CSS / JavaScript)

## Project Profile: Star Eater Retro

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
- **Audio ladder.** Every effect ships as Opus, AAC (`.m4a`) and MP3 in
  `assets/audio/design/`; the ladder lives in `data/sounds.json` and
  `pickExtension` in `js/modules/audio/sfx/sample-bank.ts` picks the first
  format the browser plays. Music is synthesised at run time.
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

Apply these rules to every web page, component, stylesheet, or script from the
first version onward. This skill covers implementation. It does not replace the
adjacent skills:

- **`seo`** — URLs, indexation, structured data, AI search visibility, meta
tags.

- **`wcag-aa`** — WCAG 2.2 Level A and AA (baseline, non-negotiable).

- **`wcag-aaa`** — WCAG 2.2 Level AAA (extended goal).

Read those skills in full before building or modifying any page. This skill
assumes them and only covers what they do not. On conflict between this skill
and `seo`, `wcag-aa`, or `wcag-aaa`: accessibility wins, then SEO, then this
skill.

## 0. Standards Baseline (2026)

Pinned standards. Do not silently downgrade.

- **ECMAScript 2026** (ECMA-262 17th edition, approved June 2026).

- **WCAG 2.2** (55 A + AA criteria; SC 4.1.1 Parsing removed).

- **Core Web Vitals** Google 2026 thresholds: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤
0.1.

- **Nu HTML Checker** (WHATWG-endorsed) and the **W3C CSS Validator**.

- **Baseline widely available**: cascade layers, container queries, `:has()`,
CSS nesting, logical properties, `subgrid`, `color-mix()`, `oklch()`.

- **Iconify** as the canonical icon catalog (300k+ icons across Lucide,
Phosphor, Tabler, Material, Font Awesome and others).

## 1. Core Rules

- No inline diagnostic suppression. Do not use `eslint-disable`, `@ts-ignore`,
`// @ts-nocheck`, `/* stylelint-disable */`, `<!-- htmlhint-disable -->`, or any
equivalent. Fix the root cause (see `.claude/rules/error-handling.md`).

- No absolute paths in HTML, CSS, JS, or config. Use relative URLs (`./`, `../`)
or framework-relative paths (see `.claude/rules/path-governance.md`).

- **No emojis anywhere on the website.** This is absolute and covers: visible
body content, headings, navigation labels, button text, link text, alt text,
`title` attributes, `aria-label`, `aria-describedby` text, meta description,
Open Graph and Twitter card titles and descriptions, structured data string
values, favicons and app icons, placeholder text, validation messages, toast and
console output, and icon slots. Use an icon from the Iconify catalog or an
inline SVG instead (Section 8.3). An emoji in any of these locations is a
defect.

- Every generated page must be reproducible from source. Do not hand-edit build
output.

- HTML, CSS, and JS must each pass their validators with **zero errors**
(Section 14). Drive warnings to zero as well; where the Nu Checker adds a new
best-practice warning after publication, resolve it in the same change that
touches the file.

- **All CSS and JavaScript is external.** No inline `<style>`, no internal
`<style>` blocks, no `style="..."` attributes, no inline `<script>`, no
`onclick` / `onload` / `onerror` handlers. The only permitted exceptions are the
build-generated critical CSS block and the declarative import map (Section 3.1).

## 2. Strict Folder Structure

Canonical layout. Do not invent parallel conventions.

```text
project-root/
  index.html
  css/
    above-the-fold.css
    main.css
    components/
      <component>.css
  js/
    above-the-fold.js
    main.js
    modules/
      <module>.js
  assets/
    fonts/
      <family>-<weight>.woff2
      <family>-<weight>.ttf        # local fallback, mandatory
      <family>-<weight>.otf        # local fallback, mandatory
    images/
      branding/              # logo and icons only
      design/                # images used in page design and layout
      galleries/
        <gallery-name>/      # one folder per gallery
    video/
      branding/
      design/
      galleries/
        <gallery-name>/
    audio/
      branding/
      design/
      galleries/
        <gallery-name>/
```

Rules:

- `index.html` MUST exist at the project root. No nested landing pages.

- All CSS under `css/`. All JavaScript under `js/`. All media and fonts under
`assets/`.

- Media partitioned by type (`images/`, `video/`, `audio/`) then by purpose
(`branding/`, `design/`, `galleries/`).

- `branding/` holds only logos and icons. `design/` holds only layout and
decorative media. `galleries/` holds one subfolder per gallery; no gallery media
loose in `galleries/`.

- **Do not** create `img/`, `styles/`, `scripts/`, `media/`, `static/`,
`assest/`, or any parallel convention. `assets/` is canonical.

- Fonts under `assets/fonts/` are lowercase kebab-case: `inter-400.woff2`,
`inter-400.ttf`, `playfair-display-700.otf`.

- File and folder names are lowercase kebab-case: `hero-banner.avif`, `product-
card.css`, `analytics.js`.

- One gallery per subfolder; cross-gallery references prohibited.

- One component per file under `css/components/`, one module per file under
`js/modules/`; no barrel files.

## 3. HTML Structure and Semantics

### 3.1 Document skeleton

- `<!DOCTYPE html>` and exactly one `<html>` with the correct `lang`.

- `<head>` order: charset, viewport, title, meta description, canonical, preload
hints (LCP image, primary font), blocking stylesheet (`css/above-the-fold.css`
only), import map, deferred module scripts.

- The only permitted inline CSS is a build-generated `<style>` block containing
critical CSS extracted from `css/above-the-fold.css`. The only permitted inline
JS is the declarative `<script type="importmap">`.

### 3.2 Landmarks and headings (WCAG 2.2)

- Exactly one `<main>`. Exactly one unlabeled top-level `<header>` (banner) and
one unlabeled top-level `<footer>` (contentinfo). Any additional `<nav>`,
`<aside>`, or `<section>` acting as a landmark MUST have an accessible name
(`aria-label` or `aria-labelledby`).

- Exactly one `<h1>` per page. No skipped heading levels.

- Use `<ul>` / `<ol>` for repeated contiguous groups (navigation, card lists,
breadcrumbs).

### 3.3 Elements

- No `<div>` or `<span>` for interactive controls. Use `<button>`, `<a href>`,
`<input>`, `<select>`, `<textarea>`, `<dialog>`. Never `<div onclick>`.

- IDs are unique. Do not use IDs for styling.

- No `<table>` for layout.

- Inline `<svg>` icons: `role="img"` + ``, or `aria-hidden="true"` when
decorative (Section 8.3).

- Use `<blockquote cite>` for quotations.

- No deprecated elements (`<center>`, `<font>`, `<marquee>`, `<blink>`, `<big>`,
`<strike>`, `<tt>`).

- Custom elements need a hyphenated name and must be registered.

- No `target="_blank"` without `rel="noopener noreferrer"`.

## 4. CSS Architecture

### 4.1 External, modular, layered

- All CSS external. `css/above-the-fold.css` is the only blocking stylesheet.

- One cascade layer order, declared once at the top of `css/main.css`: `@layer
reset, tokens, base, layout, components, utilities, overrides;`.

- Unlayered styles beat every layer. No unlayered rules outside the reset or a
commented exception.

- Design tokens in `:root` inside the `tokens` layer: colors, spacing,
typography, radii, shadows, z-index scale, breakpoints. No magic numbers.

- Each component in `css/components/`, adding only to the `components` layer. A
component file must not redefine tokens or override another component.

- Prefer logical properties (`margin-inline`, `padding-block`, `inset-inline-
start`, `inline-size`, `block-size`).

- Use `:has()` for parent and sibling state where it removes a JS class toggle.

- Use native CSS nesting; do not ship Sass/Less-only syntax.

- Use `@container` for component-local responsiveness. Set `container-type` only
on intentional layout boundaries.

- Use `clamp()` for fluid type and spacing; `rem` for text sizes.

- No `!important`. Fix specificity or layer order instead.

- No ID selectors for styling; keep specificity at or below (0,2,0) for 95% of
rules.

- Wrap non-essential animation in `@media (prefers-reduced-motion: no-
preference)`.

- Dark mode via `prefers-color-scheme` and custom properties, not a duplicate
stylesheet.

- Vendor prefixes come from the build tool. Do not hand-write prefixes.

- Print styles: hide navigation, expand link URLs with `::after`.

### 4.2 Above-the-fold CSS

- `css/above-the-fold.css` contains only what renders the initial viewport:
reset subset, token subset, header, navigation, hero, LCP element layout.

- Target under 10 KB uncompressed. Inlining 5–10 KB typically cuts LCP by
200–500 ms on 3G.

- No rules for below-the-fold sections, modals, galleries, or footers.

- It is the only blocking `<link rel="stylesheet">`. Build-time inlining into
`<head>` is equivalent and permitted.

## 5. JavaScript

### 5.1 External, modular, ES2026

- All JS external. No inline blocks, no inline handlers.

- Every script is an ES module (`<script type="module">`). Do not add `defer` to
module scripts.

- Use ES2026 features where they simplify code: `Array.fromAsync`,
`Error.isError`, `Math.sumPrecise`, `Uint8Array` base64/hex conversion,
`Iterator.concat`, `Iterator.from` and iterator helpers, `Map`/`WeakMap`
`getOrInsert`, `JSON.parse` source text access, `RegExp.escape`, `Promise.try`,
`Set` methods, explicit resource management (`using`, `await using`,
`DisposableStack`). Do not use features not standardized in ES2026.

- Use a single `<script type="importmap">` for short specifiers. Do not
reintroduce RequireJS, SystemJS, or a bundler whose only job is specifier
resolution.

- No globals except one deliberate `window` namespace when unavoidable.

- No `innerHTML` with untrusted input. Use `textContent`, `createElement`, or an
escaping template engine. If unavoidable, sanitize with DOMPurify.

- No `eval`, `new Function`, dynamic code execution, or `document.write`.

- Fetch with `AbortController` timeout; handle non-2xx, network errors, and
aborts explicitly. No swallowed errors.

- Never leave a promise unhandled.

- State scoped to the component or module; no mutable globals.

- Cache DOM queries used more than once; do not query in loops.

- Event delegation for lists; no per-row listeners.

- Remove listeners, `AbortController` signals, and `ResizeObserver` /
`IntersectionObserver` / `MutationObserver` in cleanup.

- TypeScript: `strict: true`, no `any` escape hatches, no `@ts-ignore`.

- No polyfills for unsupported browsers. Declare browser support in the README.

### 5.2 Single responsibility and orchestrators

- Every module under `js/modules/` has exactly one responsibility and one reason
to change.

- No module both orchestrates and implements. Orchestration lives only in
orchestrator files.

- `js/above-the-fold.js` imports only what is required to make the initial
viewport interactive (navigation toggle, hero interaction, cookie banner if in
the first viewport). It must not import below-the-fold modules.

- `js/main.js` is the deferred orchestrator; it dynamically imports the rest:
`const { initGallery } = await import('./modules/gallery.js');`.

- Orchestrators list imports explicitly. No barrel files.

- Circular imports prohibited; extract a third module instead.

- Modules export `init` (or a named entry) and pure helpers. No side effects on
import; the orchestrator calls `init`.

### 5.3 S.O.L.I.D. mapped to modules

- **S** — one module, one responsibility; one orchestrator per entry point.

- **O** — add a module rather than editing dispatch logic.

- **L** — every `init()` satisfies the same contract (idempotent, returns a
disposer); callers never special-case modules.

- **I** — modules accept a narrow options object; do not pass whole app state.

- **D** — depend on injected abstractions (`fetch`, storage adapter, event bus),
not `window`, hardcoded URLs, or concrete selectors.

## 6. Reactive UI Without a Framework

- Use a Proxy-backed reactive store or a signal-like primitive. Do not hand-roll
an observer pattern per feature.

- One store per feature. Components subscribe; they do not poll.

- Every subscription returns a disposer; the orchestrator tears them down.

- Reactive updates must not cause layout shift and must announce meaningful
changes to assistive technology via live regions per `wcag-aa`.

- No `setInterval` polling. Use events, `MutationObserver`,
`IntersectionObserver`, or `ResizeObserver`.

- If a framework is in use, use its reactive primitives; do not layer a second
reactive system.

## 7. Performance and Core Web Vitals

Targets (Google 2026, mobile field data): **LCP ≤ 2.5 s**, **INP ≤ 200 ms**,
**CLS ≤ 0.1**.

- Critical CSS inlined or served as small blocking `above-the-fold.css`; all
other CSS deferred.

- Never `loading="lazy"` on the LCP image or any above-the-fold image. Use
`loading="eager"` and `fetchpriority="high"` on the LCP image.

- `width` and `height` on every `<img>`; `loading="lazy"` only below the fold.

- `srcset` and `sizes` on responsive images; AVIF primary, WebP fallback,
JPEG/PNG safety net.

- Above-fold image budget under 500 KB.

- Preload the LCP image and primary font; preconnect to required origins.

- No render-blocking third-party scripts; load analytics on interaction or idle.

- Minify and compress; serve gzip or brotli.

- Long `Cache-Control` with content-hashed filenames.

- Code-split by route or interaction; ship no unused CSS or JS.

- Measure with Lighthouse and WebPageTest before declaring done.

## 8. Visual Assets

### 8.1 Images

Every content image via `<picture>` in this exact order:

1. **AVIF** (`type="image/avif"`) — primary.
2. **WebP** (`type="image/webp"`) — fallback.
3. **JPEG** or **PNG** (`<img src>`) — safety net; PNG only when alpha is
required.

- Quality 72–78 for AVIF and WebP. Progressive JPEG for any remaining JPEG.

- SVG for line art, logos, and icons.

- Every `<img>` has descriptive `alt`; decorative images use `alt=""` (empty
string, no space).

- Never start `alt` with "image of" or "photo of".

- `alt` ≤ ~125 characters; complex charts get a short `alt` plus an accessible
data table.

- The LCP image must not be lazy-loaded.

### 8.2 SVG Logos

- **Every logo and brand mark is SVG.** Never ship a logo as PNG, JPEG, or any
raster format. A rasterized export of an SVG is not acceptable, because it
destroys resolution independence and retina sharpness.

- Every SVG logo uses `viewBox`; remove fixed `width`/`height` from the root so
CSS controls sizing.

- Normalize by **height**, not width, when placing logos in a row (`height:

2rem; width: auto; object-fit: contain`). Logos have different aspect ratios;
forcing equal widths looks chaotic.

- **Dark mode requires an explicit variant.** Ship a light variant (for dark
backgrounds) and a dark variant (for light backgrounds) and swap with
`<picture>` and `prefers-color-scheme`, with no JavaScript:

  ```html
  <picture>
    <source media="(prefers-color-scheme: dark)"
            srcset="./assets/images/branding/logo-light.svg">
    <img src="./assets/images/branding/logo-dark.svg"
         alt="Brand name" width="160" height="40">
  </picture>
  ```

  If the brand has only one variant, fall back to a single-color mark with
`fill="currentColor"` driven by a theme CSS variable.

- Multicolor logos keep their fills; do not blanket-convert them to
`currentColor`. Only single-color UI marks may use `currentColor`.

- Never draw or synthesize a logo. Use the supplied asset, optimized with SVGO.

- Logo + visible product name nearby: `alt=""`. Logo strip only:
`alt="{Brand}"`. Decorative row with `aria-label` on the `<ul>`: empty `alt` per
image.

- Do not animate logo opacity separately from the wordmark unless the motion
skill requires it.

- Store under `assets/images/branding/` (and `assets/images/branding/` only).

Never under `design/` or `galleries/`.

### 8.3 Icons — Iconify, inline SVG, and the icon-font prohibition

**The rule: use Iconify as the catalog, inline SVG as the delivery.** These are
not alternatives; they are one pipeline.

- **Iconify is the canonical icon source.** Browse and select from Iconify's
300k+ catalog across Lucide, Phosphor, Tabler, Material, Font Awesome, and
others. Every icon must be referenced by its Iconify name (`mdi:home`,
`lucide:arrow-right`, `ph:check`) so the source is traceable and reproducible.

- **Delivery, in order of preference:**

  1. **Build-time extraction to inline SVG (preferred).** Resolve each Iconify
name at build time to its SVG markup and inline it, or emit it into a single
`icons.svg` sprite of `<symbol id="{slug}" viewBox="...">` definitions. Zero
runtime JavaScript, deterministic builds, works offline, renders under SSR, and
inherits `currentColor`. This is the default for every static and SSR site.
  2. **`iconify-icon` web component (dynamic surfaces only).** Use `<iconify-
icon icon="mdi:home"></iconify-icon>` only where icons are chosen at runtime
(admin panels, CMS previews, user-configurable dashboards) and build-time
extraction is not feasible. The web component fetches icon data from the Iconify
API and renders SVG in Shadow DOM. It **requires JavaScript**, so it must never
be the only path for content that must render without JS.
  3. **Local Iconify JSON bundle.** When the API must not be contacted at
runtime, host the Iconify API yourself or bundle only the referenced icons as
local IconifyJSON and render inline SVG from that data.

- **Anti-layout-shift rule for the web component.** The web component renders
asynchronously; add this to `css/above-the-fold.css` to prevent CLS:

  ```css
  iconify-icon { display: inline-block; width: 1em; height: 1em; }
  ```

- **Progressive enhancement.** Any icon delivered by the web component must have
a build-time or server-rendered fallback: either the extracted inline SVG in the
initial HTML, or a `<noscript>` with the SVG, or a server-rendered `<svg>` that
the component hydrates. A page whose icons disappear without JavaScript fails
Section 14.

**Inline SVG beats icon fonts on every axis for 2026-era browsers:**

- Multi-color and per-element styling.

- `currentColor` inheritance: `stroke="currentColor"` or `fill="currentColor"`
means the icon takes the surrounding text color automatically.

- No FOIT (Flash of Invisible Text); no glyph missing while a font loads.

- No CORS failures, no ad-blocker stripping of font requests, no user-stylesheet
glyph overrides.

- Predictable vertical alignment; no font-metric surprises.

- Measurably better CLS: icon fonts shift layout when the font swaps in; inline
SVG does not.

- Native accessibility: `role="img"` + `` for standalone meaning; `aria-
hidden="true"` when adjacent to visible text.

**Icon fonts are prohibited.** Do not use Font Awesome as a webfont, Material
Icons Ligature, or any `@font-face`-delivered icon set. Legacy maintenance of an
existing icon font is the only exception and must be scheduled for migration.

**Icon accessibility patterns (mandatory):**

- Standalone informative icon (no adjacent text): `<svg
role="img">Download</title>...</svg>`.

- Icon next to a visible text label: `aria-hidden="true"` on the SVG so it is
not double-announced.

- Icon-only interactive control: `aria-label="Close"` on the `<button>` or
`<a>`, and `aria-hidden="true"` on the inner SVG.

- Decorative icons: `aria-hidden="true"` and no ``.

- Never use an emoji as an icon. Section 1 prohibits emoji in every location an
icon would appear.

### 8.4 Video — AV1/VP9-first with mandatory H.264 fallback

Source ladder, exactly this order in the markup:

1. **AV1** — `type="video/mp4; codecs=av01..."` or WebM with AV1.
2. **VP9** — `type="video/webm; codecs=vp9"`.
3. **H.264** — `type="video/mp4; codecs=avc1..."`. Mandatory final fallback.

**WebKit compatibility module (mandatory).** iOS Safari and WebKit WebViews may
select the first `<source>` and fail to fall back; if that source is AV1 or VP9,
audio may mute, autoplay may be blocked, or `NotAllowedError` may be thrown.
Because the project uses AV1/VP9-first, the following is required:

- Ship `js/modules/media-codec-swap.js` as part of `js/above-the-fold.js`
whenever a video is above the fold.

- The module detects WebKit (`navigator.vendor === 'Apple Computer, Inc.'` or a
`canPlayType` feature test) and, before the first `play` or `canplay`, reorders
the `<source>` elements so the H.264 source is first for WebKit. On other
engines, the AV1/VP9 order is preserved.

- The module must run without inline script, must not block first paint, and
must be listed in the component file with a one-line comment explaining why it
exists.

- A video that ships AV1/VP9-first without this module is a defect. A video that
ships without an H.264 source at all is a defect.

Additional video rules:

- Every `<video>` has `controls`, `preload="metadata"`, `width`, `height`, and a
poster (AVIF/WebP/JPEG per Section 8.1).

- Autoplaying video must be `muted`, `playsinline`, and carry no essential
audio. Provide a visible pause control.

- `<track kind="captions">` for any video with speech; a transcript link for any
video over 60 seconds.

- Store under `assets/video/{branding,design,galleries}/`.

### 8.5 Audio

Source ladder, exactly this order:

1. **Opus** — `type="audio/ogg; codecs=opus"` or `audio/webm; codecs=opus"`.
2. **AAC** — `type="audio/mp4; codecs=mp4a.40.2"`.
3. **MP3** — `type="audio/mpeg"`. Mandatory final fallback.

- MP3 mandatory. Never ship Opus-only or AAC-only.

- Every `<audio>` has `controls`, `preload="metadata"`, and a transcript link.

- Autoplaying audio is prohibited; do not start audio without a user gesture.

- Store under `assets/audio/{branding,design,galleries}/`.

## 9. Typography — Google Fonts with local TTF/OTF fallback

### 9.1 Choosing the pairing

Pick a pairing that represents the niche. Use a proven safe pair from this table
unless the brand has a documented reason to deviate:

| Niche | Heading | Body | Why |
| --- | --- | --- | --- |
| Technical docs / dashboards | Inter | Inter | Neutral family, OT-rich |
| Long-form reports | Inter | Source Sans 3 | Sans+sans; body more readable |
| Editorial / narrative | Source Serif 4 | Source Sans 3 | Same Source family |
| Magazine | Playfair Display | Lora | Personality serif heading; serif body |
| Long-form reading | Merriweather | Open Sans | Classic serif+sans, safe |
| Technical + brand | IBM Plex Sans | IBM Plex Sans | Built for docs; coherent |
| Engineering notebooks | JetBrains Mono | Inter | Mono headings signal code |
| Modern / clean | Montserrat | Open Sans | Geometric heading, humanist body |
| Startup | Space Grotesk | Space Mono | Tech-forward, coherent |

Pairing principles (Lupton / Brown / Spiekermann): heading and body should share
at least one of {stress angle, x-height, terminal style} and contrast in at
least one of {weight, scale}. Concord (same family) is always safe. Two sans-
serifs that look almost identical (Roboto + Open Sans) is a conflict, not a
pair. Body type carries most of the reading weight; choose the body font first.
Display fonts (Abril Fatface, Bebas Neue, Oswald) are headings only.

Load only the weights you use (usually 2–3). Do not load 6+ weights "to be
safe". Use variable fonts (`wght@100..900`) where available so one file covers
all weights.

### 9.2 Loading and fallback (mandatory)

Every font must have a **local TTF or OTF fallback committed under
`assets/fonts/`**. The font stack must never depend on a live third-party
request to render text.

Required implementation:

1. **Primary source: self-hosted WOFF2 under `assets/fonts/`.** This removes the
third-party DNS lookup and TLS handshake, eliminates the privacy dependency, and
makes the build deterministic.
2. **Local TTF or OTF fallback, also under `assets/fonts/`.** Declare both
formats in the same `@font-face``src` list, WOFF2 first and TrueType/OpenType
second:

   ```css
   @font-face {
     font-family: 'Inter';
     src: url('../assets/fonts/inter-400.woff2') format('woff2'),
          url('../assets/fonts/inter-400.ttf') format('truetype');
     font-weight: 400;
     font-style: normal;
     font-display: swap;
     unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+2000-206F,
                    U+2074, U+20AC;
   }
   ```

   Provide `.otf` instead of `.ttf` for families that ship OpenType only. The
fallback file is required even when the WOFF2 is present, so that a build, CDN,
or MIME misconfiguration degrades to a local file rather than a missing font.
3. **Metric-matched synthetic fallback.** `font-display: swap` on its own causes
CLS: the fallback paints at one x-height and the web font swaps at another.
Declare a synthetic fallback face that points at a local system font and
overrides its metrics to match the web font:

   ```css
   @font-face {
     font-family: 'Inter Fallback';
     src: local('Arial');
     ascent-override: 90.49%;
     descent-override: 22.56%;
     line-gap-override: 0%;
     size-adjust: 107.2%;
   }
   ```

   Use the values generated by `next/font/google`'s `adjustFontFallback` or an
equivalent generator; do not invent percentages. Insert the synthetic fallback
between the web font and the generic family:

   ```css
   --font-body: 'Inter', 'Inter Fallback', system-ui, -apple-system, sans-serif;
   ```

4. **Preload the above-the-fold variant.** `<link rel="preload"
href="./assets/fonts/inter-400.woff2" as="font"
type="font/woff2" crossorigin>`.
Do not preload every weight.
5. **Subset.** Request only the Latin range (and `latin-ext` only if the content
needs it). Use `unicode-range` in each `@font-face`.
6. **If the project chooses to also load from the Google Fonts CDN,** it must be
an enhancement, never the only source: preconnect to `fonts.googleapis.com` and
`fonts.gstatic.com` (with `crossorigin`), and keep the self-hosted WOFF2 + local
TTF/OTF stack as the base. A page that renders blank or fallback-only when
Google is unreachable fails Section 14.
`font-display` is `swap` for body and UI text; `optional` is acceptable for
decorative display faces where a swap would be visually disruptive.

## 10. Formulas and Equations (LaTeX)

- Every formula and equation in HTML is authored in LaTeX and rendered by the
project's math renderer (MathJax or KaTeX). No image, SVG substitute, HTML
entity, or plain-text approximation.

- Inline math uses `\(...\)` or `$...$` per renderer configuration; display math
uses `\[...\]` or `$$...$$`.

- The LaTeX source in HTML must be byte-identical to the LaTeX source in the
corresponding Markdown whitepaper.

- A page without a configured math renderer must contain no formulas.

- A formula that does not render, renders with fallback glyphs, or emits a
renderer console warning is a defect.

## 11. Link and Media Integrity (Zero Tolerance)

- Every `src`, `href`, `srcset`, `poster`, and `url()` resolves to an existing
file.

- Every `<picture>`, `<video>`, and `<audio>` includes its full fallback ladder
(Sections 8.1, 8.4, 8.5). A missing fallback is a defect.

- Every font referenced in `@font-face` exists under `assets/fonts/` in both
WOFF2 and TTF/OTF form.

- Every `<a href>` resolves to a real destination or a real fragment. `href="#"`
and `href="javascript:..."` are prohibited.

- No orphan media or fonts: every file under `assets/` is referenced by at least
one page.

- No cross-gallery references.

- Every `#fragment` has a matching `id` on the same page.

- Redirect chains longer than one hop are defects.

- External links returning 4xx or 5xx must be fixed or removed.

## 12. Security

- **Content Security Policy**: strict header; no `unsafe-inline` or `unsafe-
eval` unless documented per page.

- **Subresource Integrity**: `integrity` + `crossorigin="anonymous"` on every
third-party `<script>` and `<link rel="stylesheet">`.

- **HTTPS only**; no mixed content.

- **No secrets in client code.**

- **Cookies**: `HttpOnly`, `Secure`, `SameSite=Lax` or `Strict` by default.

- **Forms**: CSRF tokens, `autocomplete` attributes, server-side validation and
rate limiting.

- **Headers**: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-
origin-when-cross-origin`, `Permissions-Policy`.

- **Redirects**: allowlist targets to prevent open redirects.

- **PostMessage**: explicit `targetOrigin`; validate `event.origin`.

- **URL parameters**: never interpolate untrusted values into `innerHTML`,
`eval`, `document.write`, or `location.href` without encoding.

## 13. Responsive Design and Device Tiers

| Tier | Min width | Typical devices |
| --- | --- | --- |
| T1 Mobile | base | Phones, portrait and landscape |
| T2 Large mobile | 640 px (40 rem) | Large phones, small tablets |
| T3 Tablet | 768 px (48 rem) | iPad portrait, half-screen desktop |
| T4 Laptop / small desktop | 1024 px (64 rem) | iPad landscape, laptops |
| T5 Desktop | 1280 px (80 rem) | Standard desktops |
| T6 Large desktop | 1440 px (90 rem) | Wide desktops, external monitors |

- Works from 320 CSS px upward. No horizontal scroll except intentional,
keyboard-accessible scrollers.

- Fluid type and spacing via `clamp()`.

- Touch targets ≥ 24 × 24 CSS px (2.5.8) and preferably ≥ 44 × 44 (2.5.5).

- Hover states have focus and active equivalents; nothing depends on hover
alone.

- Test with the virtual keyboard open and in both orientations.

## 14. Validation, Audit, and Verification (Zero Tolerance)

### 14.1 Automated gates

- **HTML**: Nu HTML Checker — zero errors, zero warnings.

- **CSS**: W3C CSS Validator — zero errors, zero warnings.

- **JavaScript**: project lint and type checks — zero errors; ES2026 syntax
parses under the build toolchain.

- **Links**: internal checker confirms every `href` resolves; external checker
confirms 2xx or a documented expected redirect/4xx.

- **Media and fonts**: every `src`, `srcset`, `poster`, `url()`, and `@font-
face` source resolves; every ladder is complete; every font has WOFF2 + TTF/OTF.

- **Formulas**: render with no console warnings and no fallback glyphs.

- **Icons**: every Iconify name resolves at build time; no icon font is loaded;
no emoji appears anywhere (Section 1).

- **Accessibility**: `wcag-aa` checklist (mandatory), `wcag-aaa` where targeted.

- **SEO**: `seo` checklist.

- **Performance**: Lighthouse mobile LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.

### 14.2 Manual audit checklist

- No `console.log` / `warn` / `error` shipped unless routed through the
project's structured logger.

- No `debugger`, no TODO without an issue reference, no commented-out blocks.

- No inline styles, internal `<style>`, inline handlers, or inline `<script>`
(except the build-generated critical CSS and import map).

- Folder structure matches Section 2 exactly; no stray `img/`, `styles/`,
`scripts/`, `media/`, `static/`, `assest/`.

- Every `<img>` has `alt`, `width`, `height`; the LCP image is `loading="eager"`

- `fetchpriority="high"`.

- Every logo is SVG with a dark-mode variant (or a `currentColor` mono
fallback).

- Every icon is inline SVG or a build-time-extracted sprite; no icon font
request in the network panel.

- Every `<video>` has the AV1 → VP9 → H.264 ladder and the WebKit codec-swap
module; every `<audio>` has Opus → AAC → MP3.

- Every font has WOFF2 + local TTF/OTF + a metric-matched synthetic fallback;
preload covers only the above-the-fold weight.

- No orphan media or fonts under `assets/`; no cross-gallery references.

- No emoji in content, alt text, meta, OG tags, or icon slots.

- Dark mode, reduced motion, and print styles behave correctly.

- Tested at every tier in Section 13, in Chromium and at least one of Firefox or
WebKit.

- Add a CI check covering every gate.
to one error is blocked. A PR that introduces a new warning is blocked until
resolved or the validator version is pinned with a documented reason.

## 15. Build Tooling Agnosticism

- **Plain HTML**: no build step; minify at serve time.

- **Astro, Next.js, Nuxt, SvelteKit**: respect routing and asset pipeline; do
not hand-write `dist/`; do not bypass the framework's image, font, or script
components. Verify critical CSS extraction matches Section 4.2.

- **Hugo, Eleventy, Jekyll**: respect the content pipeline; no editing generated
files; templates must emit compliant HTML.

- **WordPress themes**: `wp_enqueue_script` / `wp_enqueue_style` for all assets;
no direct `<script>` or `<link>` in templates; semantic block-editor output;
child theme if modifying a parent.

## 16. What This Skill Does Not Cover

- **SEO**: `.claude/skills/seo/SKILL.md`.

- **Accessibility**: `.claude/skills/wcag-aa/SKILL.md` (mandatory) and
`.claude/skills/wcag-aaa/SKILL.md` (extended).

- **Server configuration** (TLS, headers, CDN, WAF): deployment documentation.

This skill only states what the page requires from the server.

---
This skill is the implementation companion to `seo`, `wcag-aa`, and `wcag-aaa`.
Together they cover every rule an AI-built web page must satisfy.
