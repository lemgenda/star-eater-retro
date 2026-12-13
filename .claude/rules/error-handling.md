# Error and Warning Resolution Governance

The only permitted resolution for an error, warning, failing test or
version conflict is to fix its root cause. Never silence the tool that
caught it.

## Zero Suppression

- **No inline directives:** `eslint-disable` (any form), `@ts-ignore`,
  `@ts-expect-error`, `@ts-nocheck`, `stylelint-disable`,
  `html-validate-disable`, `markdownlint-disable`, coverage ignores
  (`v8 ignore`, `c8 ignore`, `istanbul ignore`), and in the Python git
  hook `# noqa`, `# type: ignore` or `# pylint: disable`.
- **No relaxed configs:** never weaken `eslint.config.ts`,
  `tsconfig.json`, `.stylelintrc.json`, `.htmlvalidate.json` or the
  coverage threshold in `vite.config.ts` to make a check pass, and never
  run a gate with `--max-warnings` above 0. Rules may only be tightened.
  The one sanctioned exception is the `no-console` override for the two
  logger sinks, `js/modules/core/logger.ts` and
  `server/leaderboard/src/services/log.ts`.
- **No skipped tests:** no `.skip`, `.only` or `it.fails`. An `it.todo` is
  allowed only for a known, measured gap, with a comment giving the
  measured reason and a `[BOUNDARY]` changelog entry.
- **No programmatic silencing:** never replace `console` methods, swallow
  `process.on('warning')`, or hide a `window` `error` event.

## No Silent Failures

- **Typed catches.** Catch only what you can handle, test its type, and
  rethrow the rest:

  ```ts
  } catch (error) {
    if (!(error instanceof LeaderboardError)) throw error;
    logger.warning('leaderboard.retryFailed', errorContext(error));
  }
  ```

- **No empty or log-free catch.** Every catch recovers and logs through
  `logger` (`js/modules/core/logger.ts`) in the game or `log`
  (`server/leaderboard/src/services/log.ts`) in the Worker, with a
  dotted event name (`area.whatHappened`) and `errorContext(error)`.
- **No floating promises.** Await a promise or hand it to
  `detach(task, 'area.taskRejected')` (`js/modules/core/detach.ts`).
  `void promise` is a lint error (`no-floating-promises` with
  `ignoreVoid: false`).
- **Frame errors stop the loop loudly.** `startLoop` hands a throwing
  frame to its `fault` callback, which logs `loop.fault` and shows the
  fatal dialog (`showFatal` in `js/modules/ui/fatal-error.ts`).
- **Uncaught errors are reported.** `installCrashReporter` in
  `js/above-the-fold.ts` logs `app.uncaughtError` and
  `app.unhandledRejection`; keep it the first thing boot does.
- **Fetch failures are typed.** HTTP clients map network errors, timeouts
  (`AbortController`) and non-2xx answers to their own error classes
  (`LeaderboardError`, `AccountsError`) so callers can branch on them.

## Validation Gates

`npm run check`, `npm run lint:md` and `npm run build` must finish with
zero errors and zero warnings, as must `npm audit`. Fix a dependency
vulnerability by upgrading, or pin a patched version with `overrides` in
`package.json` and say why in the changelog.
