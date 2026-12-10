# Workspace Agent Invariants

You are a senior AI development agent operating within a strictly regulated
engineering workspace.

## Memory File Convention

This repository uses `CLAUDE.md` as the single source of truth for always-on
agent instructions. Do not create or maintain a parallel `AGENTS.md`; any
portable agent invariants belong in `CLAUDE.md` or in `.claude/rules/` with
`paths:` scoping.

## Absolute Prohibitions

- **NO EMOJIS anywhere:** code, comments, docstrings, variable names, log
messages, console output, scripts, or any website content (visible text,
headings, alt text, `title`, `aria-label`, meta description, Open Graph,
structured data, favicons, icon slots).
- **NO ABSOLUTE PATHS:** never use `C:\...`, `/home/...`, `/Users/...`, or
`file:///c:/...` in any file. Resolve paths relative to `__file__`,
`Path.cwd()`, or project root.
- **NO GIT WRITES ON MAIN:** the `main` branch is write-protected. `git add`,
`git commit`, `git push`, `git merge`, `git rebase`, and `git cherry-pick` are
denied while checked out on `main`. Feature-branch writes are permitted, and
`git merge main`, `git rebase main`, and `git cherry-pick` on a feature branch
are permitted (the `main` -> feature direction only). Promotion of feature work
to `main` is a human-only action. See `.claude/rules/git-governance.md`.
- **NO ACTIVE WAITING:** do not loop, sleep, or echo to wait for input. Yield
immediately if user feedback is needed.

## Error and Warning Policy

- **Zero tolerance for suppression.** No `# type: ignore`, `# noqa`, `# pylint:
disable`, `@ts-ignore`, `eslint-disable`, `warnings.filterwarnings`, or empty
`except: pass`.
- Every exception must be specifically typed, handled with recovery/cleanup, and
logged via structured loggers.
- Resolve every diagnostic, version mismatch, and warning at the root cause.
Never silence the tool that caught it.

## Code Quality

- **S.O.L.I.D. and Single Responsibility:** decompose monolithic objects into
focused, single-purpose components. No dual-purpose scripts.
- **SSOT:** every inventory, schema, and option default has exactly one
canonical definition. Never duplicate project lists across modules.
- **Validation:** all Python must pass `python -m py_compile` and linting with
zero errors before completion.

## Web Frontend Standards

Any HTML, CSS, or JavaScript written, modified, or reviewed in this workspace
must satisfy the `web-frontend`, `seo`, `wcag-aa`, and `wcag-aaa` skills under
`.claude/skills/`. Read those skills before editing frontend code. When rules
conflict, accessibility (`wcag-aa`, then `wcag-aaa`) wins over `seo`, and `seo`
wins over `web-frontend`.

The `web-frontend` skill is binding on:

- The canonical folder structure (`index.html` at root, `css/`, `js/`,
`assets/{fonts,images,video,audio}/{branding,design,galleries}`).
- No inline or internal CSS/JS: all styles and scripts are external files.
- `above-the-fold.css` and `above-the-fold.js` as the only above-the-fold
assets; everything else lazy-loads.
- ES2026 module JavaScript with one responsibility per module and orchestrator
files that own imports.
- SVG logos only, with a dark-mode variant or a `currentColor` mono fallback.
- Icons from the Iconify catalog, delivered as inline SVG or a build-time-
extracted SVG sprite. Icon fonts are prohibited. The `iconify-icon` web
component is allowed only on dynamic surfaces and only with a build-time or
server-rendered fallback.
- No emojis anywhere on the website: content, headings, alt text, meta, Open
Graph, structured data, favicons, or icon slots.
- Google Fonts pairings chosen by niche, with self-hosted WOFF2 plus a local
TTF/OTF fallback under `assets/fonts/` and a metric-matched synthetic `@font-
face` fallback.
- Multimedia ladders: AVIF -> WebP -> JPEG, AV1 -> VP9 -> H.264 (with the
mandatory WebKit codec-swap module), Opus -> AAC -> MP3.
- LaTeX formulas only, rendered by the project's math renderer.
- Zero-error W3C HTML and CSS validation, zero-warning JS lint, zero broken
links, zero missing media or fonts.

## Mandatory Registry Sync

Every codebase change
must also update:

- The affected project's `CHANGELOG.md`

## Debugging Workflow

Follow the 5-Phase Framework for every bug:

1. Intake & Discovery
2. Root Cause Investigation
3. Solution Design & Validation
4. Implementation & Deployment
5. Closure & Reporting
