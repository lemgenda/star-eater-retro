# Accounts: Owner Setup Steps

These steps need the owner's accounts and cannot be done from the code.
They follow the accepted decisions 1, 2 and 5 of `accounts-design.md`.
Phase A works without them (nothing is exposed yet); phase B needs all
three before sign-up can go live.

## 1. One site for the game and the API (decision 1)

Session cookies only work when the game page and the API share a site.

1. Register or choose a domain and add it to Cloudflare (free plan is
   enough for DNS).
2. Host the game on that domain. Either:
   - Cloudflare Pages: connect the repository, build command
     `npm run build`, output folder `dist`; or
   - keep GitHub Pages and point a custom domain at it, with the
     Worker on a route of the same domain (step 3).
3. Add a Worker route so the API answers under `/api/` of the same
   domain, for example `example.com/api/*` to `star-eater-leaderboard`.
4. Put the domain in `ALLOWED_ORIGINS` in `server/leaderboard/wrangler.toml`
   and tell the maintainer the final URL, so the client calls `/api/v1`.

## 2. Email provider (decision 2)

1. Create a Resend or Postmark account and verify the domain.
2. Add the SPF, DKIM and DMARC DNS records the provider shows.
3. Use a sending address such as `no-reply@<domain>`.
4. Store the API key as a Worker secret (never in the repository):

   ```text
   npx wrangler secret put EMAIL_API_KEY
   ```

## 3. Workers Paid plan (decision 5)

PBKDF2 at 600,000 iterations needs more CPU time per request than the
free plan allows (10 ms). Switch the account to Workers Paid before
phase B goes live. No code change is needed; the iteration count is
`PBKDF2_ITERATIONS` in `server/leaderboard/src/accounts/passwords.ts`.

## 4. Database migration

Apply the new migration to the production database once phase A is
merged:

```text
npx wrangler d1 migrations apply leaderboard --remote
```

## 5. Legal texts (decision 9)

Approve the Terms and the Privacy Notice in English and Croatian before
phase B goes live. The maintainer drafts them; the owner decides.
