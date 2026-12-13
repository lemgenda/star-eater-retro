---
name: changelog-architect
description: >
  Writes the structured version entry that every Star Eater Retro commit adds
  to the Changelog in README.md, in step with the version in package.json.
  Use it before any git commit that changes code, data, configuration, docs
  or agent instructions, and whenever the changelog is edited.
---

# Changelog Architect

## 1. Purpose

`README.md` `## Changelog` is the project's history and the source for the
manual, the specification and release notes. Every commit that changes
code, data, configuration, documentation or agent instructions adds one
version entry (`CLAUDE.md`, "Mandatory Registry Sync"). Entries are tagged
so they can be read by a script: features, pathologies (bugs and their
fixes), boundaries (deliberate limits) and terms.

## 2. Workflow Before a Commit

1. **Read the change.** `git diff` and `git diff --staged`; note every file
   and the reason it changed.
2. **Pick the version.** Read `version` in `package.json`. Bump it with
   semantic versioning: patch for fixes, refactors, docs and tooling;
   minor for a player-visible feature, a new data field or a new Worker
   route; major only when saved data or the API breaks. Then run
   `npm install --package-lock-only` so `package-lock.json` matches.
   `GAME_VERSION` is read from `package.json` and stored with every save.
3. **Classify each logical change** as `[FEAT]`, `[PATHOLOGY-...]`,
   `[BOUNDARY]` or `[TERM]` (Section 3).
4. **Write the entry** directly under `## Changelog`, above the previous
   version, using the schema in Section 3.
5. **Sync the documents** the change touches
   (`.claude/rules/documentation-sync.md`).
6. **Run the gates:** `npm run lint:md` (the entry), then `npm run check`
   and `npm run build`. All must finish with zero errors and warnings.

## 3. Entry Schema

```markdown
### [vX.Y.Z] - YYYY-MM-DD

#### Features & Architecture (vX.Y.Z)

- **[FEAT] <Area>: <Title>**
  (`path/to/module.ts`)
  - **Mechanism**: <how it works: functions, classes, formulas>.
  - **Control Planes**: <what a person or client uses to reach it>.
  - **Invariants & Config**: <data keys, limits, settings, ids, schemas>.
  - **Status**: `ACTIVE` | `INACTIVE (Unwired)` | `DEPRECATED`

#### Pathologies & Remediations (vX.Y.Z)

- **[PATHOLOGY-NEW] <Failure Name>**
  (`path/to/module.ts`)
  - **Symptom / Recognition**: <what a player, test or log showed>.
  - **Root Cause**: <the measured cause>.
  - **Remediation**: <the fix and why it cannot recur>.
  - **Verification**: <the regression test path and its name>.

#### Boundaries & Negative Constraints (vX.Y.Z)

- **[BOUNDARY] <Area>: <Constraint>**
  (`path/to/module.ts`)
  - **Limitation**: <what is unsupported or refused, and why>.
  - **Enforcement**: <zod error, HTTP status, disabled control, lint rule>.

#### Terminology & Glossary (vX.Y.Z)

- **[TERM] <Term>**: <one-sentence definition and where it lives>.
```

- Every `####` heading carries the version in brackets, as above, so the
  headings stay unique for markdownlint (MD024).
- Leave out a `####` section with no items; never leave out the version
  header or a required sub-bullet.
- **Area** names a folder under `js/modules/` (Simulation, Combat,
  Bosses, Audio, UI, Persistence, ...) or one of Worker, Shared, Data,
  Docs, Build, Agent.
- **Control Planes** name concrete handles: an element id in `index.html`
  (`#dlg-settings`, `#set-motion`), a key binding action from
  `persistence/settings.ts`, a Worker route from
  `server/leaderboard/src/router.ts` (`POST /auth/login`), an npm
  script (`npm run check`), a workflow (`.github/workflows/ci.yml`), or
  `None - Internal`.
- **Pathology numbers.** New fixes use `[PATHOLOGY-NEW]`. Use a number
  (`[PATHOLOGY-12]`) only to revisit a numbered pathology already in the
  changelog.

## 4. Writing Rules

- **No emojis**, and no absolute paths (`CLAUDE.md`).
- Wrap prose at 80 columns; never break an inline code span or a URL.
- Put file paths, functions, data keys, element ids, events and commands
  in backticks.
- State facts that were measured: line counts, test counts, pixel
  distances, HTTP statuses, frame counts. Never invent a number.
- Forbidden filler: "improved performance", "fixed various bugs",
  "updated logic", "cleaned up code".
- A bug entry names the test that failed before the fix and passes after
  it (`CLAUDE.md`, "Debugging Workflow").
- An `it.todo` or a dependency override (`overrides` in `package.json`)
  gets a `[BOUNDARY]` entry with the measured reason.
- Code that exists but is not wired in is marked `INACTIVE (Unwired)`.

## 5. Examples

```markdown
- **[FEAT] Core: Background Tasks Through `detach`**
  (`js/modules/core/detach.ts`, `eslint.config.ts`)
  - **Mechanism**: `detach(task, event)` attaches a rejection handler that
    logs `event` at error level. All 49 `void promise` call sites use it.
  - **Control Planes**: None - Internal.
  - **Invariants & Config**: `@typescript-eslint/no-floating-promises`
    runs with `ignoreVoid: false`. Events end in `Rejected`.
  - **Status**: `ACTIVE`
```

```markdown
- **[PATHOLOGY-NEW] Cosmic Ray Hit Could Not Be Dodged**
  (`js/modules/combat/projectile-system.ts`)
  - **Symptom / Recognition**: every Cosmic Ray life loss landed on the
    frame the ray went live, with the ship 0 to 9 px from the ray.
  - **Root Cause**: the tracking beam snapped its aim onto the ship on
    every telegraph frame, so no move during the warning could escape it.
  - **Remediation**: the aim turns at `trackRate` during the telegraph.
  - **Verification**: `tests/integration/simulation.test.ts`, "F3
    exemption: the live Cosmic Ray never touches a pilot circling inside
    400 px".
```

```markdown
- **[BOUNDARY] Simulation: Level 75 Bot Clear Not Proven**
  (`tests/integration/simulation.test.ts`)
  - **Limitation**: the test bot does not defeat the level 75 boss; the
    case stays an `it.todo` with its measured reason.
  - **Enforcement**: Vitest reports it as todo; the F3 test covers the
    fairness rule directly.
```

```markdown
- **[TERM] Telegraph**: the warning phase of a boss attack, during which
  the attack is drawn but cannot hit (`data/bosses.json`).
```

## 6. Checklist

- [ ] The header version equals `version` in `package.json`, and
      `package-lock.json` was refreshed.
- [ ] Every bullet starts with `**[FEAT]`, `**[PATHOLOGY-`, `**[BOUNDARY]`
      or `**[TERM]`, and every required sub-bullet is filled.
- [ ] Every bug fix names its regression test.
- [ ] `npm run lint:md` passes.
