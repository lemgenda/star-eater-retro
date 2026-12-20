# Accounts: Owner Setup Steps

> Owner-side setup checklist retained for operational reference. It was
> written before the account rollout; do not assume any step is still pending
> or repeat a migration/DNS/provider change without checking the current
> deployment and database state first. Current account design is in
> `accounts-design.md`; deployment-specific procedures are in
> `hosting-lemgenda.md`.

These steps need the owner's accounts and cannot be done from the code.
They follow the accepted decisions 1, 2 and 5 of `accounts-design.md`.
Phase A works without them (nothing is exposed yet); phase B needs all
three before sign-up can go live. The chosen setup on `lemgenda.hr`
(cPanel site, Worker route, cPanel mailbox) is described step by step in
`hosting-lemgenda.md`.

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

1. Either use a mailbox of the site's own mail host over SMTP (set
   `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` and the `SMTP_PASSWORD` secret,
   adapter `server/leaderboard/src/accounts/smtp.ts`), or create a
   Resend account and verify the domain (secret `EMAIL_API_KEY`). SMTP
   wins when both are set.
2. Add the SPF, DKIM and DMARC DNS records the provider shows.
3. Use a sending address such as `no-reply@<domain>`, and set it as
   `EMAIL_FROM` in `server/leaderboard/wrangler.toml`.
4. Set `APP_URL` in the same file to the game's public URL; email links
   point there.
5. Store the API key as a Worker secret (never in the repository):

   ```text
   npx wrangler secret put EMAIL_API_KEY
   ```

Until `APP_URL`, `EMAIL_FROM` and a mail secret are all set, account routes
answer 503 and the game shows "Accounts are not available yet".

## 3. Workers plan (decision 5)

Workers Free is enough. The browser stretches passwords at 600,000
PBKDF2 iterations (`PROOF_ITERATIONS` in `shared/password-proof.ts`);
the Worker stores a 1,000-iteration hash of the result
(`PBKDF2_ITERATIONS` in `server/leaderboard/src/accounts/passwords.ts`),
which stays within the free plan's 10 ms of CPU time.

## 4. Database migration

Apply the new migration to the production database once phase A is
merged. Run every `npx wrangler` command in this guide from the
`server/leaderboard` folder, where `wrangler.toml` lives; from the
repository root Wrangler finds no configuration:

```text
npx wrangler d1 migrations apply leaderboard --remote
```

Phase D adds migration `0004_staff.sql`; the same command applies it.

## 5. Staff tools (phase D)

Staff tools need a key that encrypts the authenticator secrets. Create
32 random bytes in base64url and store them as a Worker secret:

```text
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
npx wrangler secret put MFA_KEY
```

Make the first admin by hand once their account exists, then sign in
and open Staff tools to set up the authenticator app. Pass this statement,
with the real nickname, as the `--command` value of
`npx wrangler d1 execute leaderboard --remote`:

```sql
UPDATE users SET role = 'admin' WHERE nickname = 'YourNickname'
```

Later admins and moderators are promoted from the staff panel. Keep the
recovery codes offline; another admin can reset a lost second factor.

## 6. Legal texts (decision 9)

Approve the Terms and the Privacy Notice in English and Croatian before
phase B goes live. Drafts are in `legal.html` and `legal-hr.html`: add the
owner's name and contact address, review the text, and remove the draft
notice in section 1.
