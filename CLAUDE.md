# Star Eater Retro: Agent Instructions

You are a senior TypeScript engineer working on Star Eater Retro, a retro
arcade space game in the browser, with an optional Cloudflare Worker for the
shared leaderboard and player accounts.

## Memory File Convention

`CLAUDE.md` is the single source of truth for always-on agent instructions.
Do not create a parallel `AGENTS.md`. Topic rules live in `.claude/rules/`
(scoped with `paths:` front matter where they apply to part of the tree);
task workflows live in `.claude/skills/`.

## Project Map

| Path | What it holds |
| --- | --- |
| `index.html`, `manual(-hr).html`, `legal(-hr).html` | Pages, EN and HR |
| `src/docs/game-spec(-hr).html` | Published game specification summary |
| `js/above-the-fold.ts` | Boot: locale, intro dialog, crash reporter |
| `js/main.ts` | Orchestrator: builds services and wires them only |
| `js/modules/<area>/` | One responsibility per module (see rules) |
| `css/`, `assets/` | Stylesheets; fonts, images, audio |
| `data/*.json` | Game content, validated by zod in `js/modules/config/` |
| `shared/` | Contracts shared by the game and the Worker |
| `server/leaderboard/` | Cloudflare Worker, D1 migrations, Worker tests |
| `tests/{unit,dom,integration,helpers}/` | Vitest suites for the game |
| `docs/` | Implementation plan, design spec, accounts and hosting guides |
| `docs/architecture/` | Style contract and invariants, ship layers, workbench |
| `docs/tracking/` | Completion report; upgrade, spawn and systems manifests |
| `docs/assets/` | Asset inventory: manifest, catalogue, licensing |
| `deploy/`, `.github/workflows/` | cPanel deploy files; CI and deploy jobs |
| `sandbox/` | Staff tools: ship workbench and showroom, built with the site |
| `tooling/` | Build helpers: page list, SEO metadata and sitemap |
| `scripts/` | Validation scripts: W3C checker, browser gate |

Stack: TypeScript 6 (strict), Vite 8, Vitest 4, zod 4, ESLint 10 with
`typescript-eslint` strict type-checked rules, stylelint, html-validate,
markdownlint-cli2, knip, the W3C Nu checker, axe-core and Playwright. Node
22.18 or later (runs `scripts/*.ts` directly); Java 11 or later for the W3C
gate.

## Commands

```sh
npm run check          # types, eslint, knip, stylelint, html-validate, vitest
npm run lint:md        # markdownlint: README, docs and agent instructions
npm run build          # typecheck, then the static site in dist/
npm run validate:all   # every gate, in order (the commit gate)
```

`validate:all` runs `npm audit`, `check`, `test:coverage` (80 % lines),
`lint:md`, `build`, `validate:w3c` and `validate:browser`. CI runs it on
every push except to `main` and on pull requests, through
`.github/workflows/full-validation.yml`; every deploy workflow runs
`check` first. Run it before every commit; every gate must pass with zero
errors and zero warnings. See `.claude/rules/validation.md` and the
`full-project-validation` skill.

## Absolute Prohibitions

- **No emojis anywhere:** code, comments, log events, tests, docs, commit
  messages and every part of the website (text, `alt`, `title`,
  `aria-label`, meta, Open Graph, structured data, favicons, icon slots).
- **No absolute paths** (`C:\...`, `/home/...`, `/Users/...`, `file:///`)
  in any file. See `.claude/rules/path-governance.md`.
- **No git writes on `main`.** Work on a feature branch; promotion to
  `main` is a human-only action. See `.claude/rules/git-governance.md`.
- **No active waiting:** never loop, sleep or poll for input; yield when
  user feedback is needed.

## No Idle Time

While checks, builds or training run, take the next task instead of
stopping. With no light task at hand, look for one: open items in
`docs/implementation-plan.md`, the next pull request, missing tests,
documents behind the code. Work in another worktree than the one under
test, keep heavy work (test suites, builds, browser runs) until the
running checks end, never poll them, and invent nothing outside the plan.

## Error and Warning Policy

Zero tolerance for suppression: no `eslint-disable`, `@ts-ignore`,
`@ts-expect-error`, `stylelint-disable`, relaxed tool configs, empty
`catch`, or `void` on a promise. Every failure is either handled with a
specific type check and recovery, or reported through the structured
logger. Details: `.claude/rules/error-handling.md`.

## Code Quality

- **S.O.L.I.D.:** `.claude/rules/solid-principles.md`.
- **SSOT:** every list, key, limit and default has one canonical home.
  `.claude/rules/ssot.md` names them.
- **Simulation determinism:** `.claude/rules/simulation.md`.
- **Worker and contracts:** `.claude/rules/server.md`.
- **Localisation:** every UI string exists in English and Croatian
  (`.claude/rules/localisation.md`).

## Web Frontend Standards

HTML, CSS and TypeScript for the pages must satisfy the `web-frontend`,
`seo`, `wcag-aa` and `wcag-aaa` skills under `.claude/skills/`. This
repository's project profile and known gaps live in
`.claude/rules/frontend-profile.md`; read it together with the skill
sections you touch before editing. On conflict, accessibility
(`wcag-aa`, then `wcag-aaa`) wins over `seo`, and `seo` over
`web-frontend`.

## Mandatory Registry Sync

Every change to code or configuration, in the same commit:

- adds a version entry to the `## Changelog` in `README.md`, written with
  the `changelog-architect` skill;
- bumps `version` in `package.json` to match (it is stored with every
  save as `GAME_VERSION`), and refreshes `package-lock.json`;
- updates the documents listed in `.claude/rules/documentation-sync.md`
  that the change touches.

## Debugging Workflow

Follow the 5-Phase Framework for every bug:

1. Intake and Discovery: reproduce it (a failing test, a probe, a browser
   run).
2. Root Cause Investigation: measure; do not guess.
3. Solution Design and Validation: fix the cause, not the symptom.
4. Implementation and Deployment: add a regression test that fails before
   the fix and passes after it.
5. Closure and Reporting: a `[PATHOLOGY-NEW]` changelog entry with the
   symptom, root cause, remediation and the verifying test.
