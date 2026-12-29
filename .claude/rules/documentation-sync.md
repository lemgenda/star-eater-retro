# Documentation Synchronisation

Documentation changes ship in the same commit as the code they describe.

## Always

- `README.md` `## Changelog`: one version entry per change, written with
  the `changelog-architect` skill, matching `version` in `package.json`.

## When the Change Touches Them

- **Work listed in `docs/implementation-plan.md`:** tick or change its
  item there. It is the only list of open work; finished or replaced
  documents are deleted, not archived.
- **Work of the final audit:** its box in `docs/audits/checklist.md`, the only
  place for the state; the report beside it holds the reason and the same box
  (`tests/unit/audit-checklist.test.ts`).
- **The look of a style or a ship invariant:**
  `docs/architecture/style-contract.md` (the owner approves changes).
- **Game rules, numbers in `data/*.json`, fairness invariants:**
  `docs/game-design-spec.md`, `src/docs/game-spec.html` and
  `src/docs/game-spec-hr.html`.
- **Collectables, spawn rules, rewards, perks, mastery, enemies,
  bosses, achievements or stats keys:** the manifests in `docs/tracking/`
  (`tests/unit/tracking-manifests.test.ts` checks the ids and the spawn
  table numbers).
- **Controls, key bindings, items, bosses, modes a player sees:**
  `manual.html` and `manual-hr.html`.
- **Accounts, roles, saves, statistics, Worker routes:**
  `docs/accounts-design.md`; owner steps in `docs/accounts-setup.md`.
- **Data the Worker stores, cookies, local storage keys:** `legal.html`
  and `legal-hr.html`.
- **Hosting, build variables, deploy files or workflows:**
  `docs/hosting-lemgenda.md` and the `README.md` development section.
- **A new or renamed UI string:** `strings-en.ts` and `strings-hr.ts`
  together.
- **Agent rules, skills, hooks or the tool chain:** `CLAUDE.md` and the
  affected `.claude/` file.

`docs/endless-evolution-design.md` is an approved design record: do not
rewrite it to follow the code, but add a dated note when the code departs
from it on purpose.

## Pairs Stay in Step

English and Croatian pages and strings change together and keep the same
sections, ids and facts. A section added in one language is added in the
other in the same commit.

## Format Gates

- Markdown (`README.md`, `docs/`, `CLAUDE.md`, `.claude/`) passes
  `npm run lint:md` with zero issues; prose wraps at 80 columns.
- HTML pages pass `npm run validate:html` and keep the document template:
  `<!DOCTYPE html>`, `html[lang]`, `head`, `body`, `header.doc-header`,
  `nav.toc-sidebar`, `main#content`, one `section` per topic with
  `aria-labelledby`, and `footer.doc-footer`.
