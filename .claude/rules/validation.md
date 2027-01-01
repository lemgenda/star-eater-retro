# Validation Before Every Commit

A change is done when `npm run validate:all` passes on it. The script is
the single list of gates; CI runs it through
`.github/workflows/full-validation.yml`. The `full-project-validation`
skill explains each gate and how to read a failure.

## Always

- Run `npm run check` while working and `npm run validate:all` before a
  commit or pull request. Never substitute targeted Vitest files or skip
  `npm audit`, `test:coverage` or `validate:browser` before opening or updating
  a pull request. When a sandbox blocks network access, run `npm audit`
  separately outside it so every gate still runs locally. Report the result
  truthfully: which gates ran, which passed, and any that could not run here
  (for example, no Java or no browser) with the reason.
- Enable the local pre-push hook with `git config core.hooksPath .githooks`;
  it runs `npm audit`, `npm run typecheck` and `npm run lint:md` before each
  push.
- A gate is never skipped, reordered or weakened to get a pass: no
  `--max-warnings` above 0, no lower coverage threshold, no checker
  message filters, no `continue-on-error` in a workflow.
- A new gate is added to `validate:all` and described in the skill in the
  same change; `ci.yml` and the deploy workflows never list gates of
  their own beyond `npm run check`.

## When the Change Adds

- **A page:** add it to `PAGES` in `tooling/pages.ts` (build inputs) and,
  with its language twin, to `DOCS` in `scripts/gate/documents.ts`; the
  W3C gate, html-validate and the axe suite then find it on their own.
- **A dialog:** nothing to register; `tests/dom/a11y.test.ts` opens every
  `dialog` in `index.html`. If an intro button opens it, add the pair to
  `INTRO_DIALOGS` in `scripts/gate/intro-dialogs.ts`.
- **A script or tool module:** put it under `scripts/` or `tooling/` (both
  type-checked, linted and covered by knip), never under the ignored
  `dist/` or `coverage/`.
- **A dependency:** pin the exact version, run `npm audit`, and make sure
  knip sees it used.
