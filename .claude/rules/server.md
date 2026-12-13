---
paths:
  - "server/**"
  - "shared/**"
---

# Worker, Database and Shared Contracts

The leaderboard and accounts run as one Cloudflare Worker
(`server/leaderboard/`) on D1, deployed by
`.github/workflows/deploy-leaderboard.yml` from `main`.

## Contracts

- Every request and response shape, limit and enum lives in `shared/` as a
  zod schema and is imported by both the game client and the Worker.
- Requests are parsed with those schemas (`readJson` then `safeParse`);
  invalid input is answered with an `HttpError`, never trusted. Database
  rows are parsed with their row schemas before use.
- A contract change is backward compatible with the deployed game, or it
  bumps `API_VERSION` / `SCORE_RULESET` and says so in the changelog.

## Database

- Migrations in `server/leaderboard/migrations/` are append-only and
  numbered (`NNNN_name.sql`). Never edit or delete an applied migration;
  add the next one.
- Queries are prepared statements with bound parameters; never build SQL
  from input. Named constants (`HIDDEN_BY_MODERATOR`, `HIDDEN_BY_BAN`)
  replace magic numbers in SQL.

## Security and Privacy

- Secrets come from Worker bindings (`env.ts`, `bindings.ts`) and are
  never committed, logged or returned. IP addresses are hashed
  (`services/ip-hash.ts`).
- Every route checks rights through the account context and staff guard;
  rate limits (`services/rate-limiter.ts`) apply to sign-in, sign-up and
  score submission.
- New stored personal data is listed in `legal.html` and `legal-hr.html`
  and included in the account data export and deletion.

## Logging and Tests

- The Worker logs only through `log()` in `services/log.ts`.
- Worker tests live in `server/leaderboard/test/` and run on the in-memory
  SQL fake (`test/helpers/sql-fake.ts`, sql.js) with every migration
  applied, as part of `npm test`.
