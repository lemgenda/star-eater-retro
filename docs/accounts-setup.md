# Accounts: Owner Setup Steps

These steps need the owner's accounts and cannot be done from the code.
They follow the accepted decisions 1, 2 and 5 of `accounts-design.md`.
Phase A works without them (nothing is exposed yet); phase B needs all
three before sign-up can go live. The chosen setup on `lemgenda.hr`
(cPanel site, Worker route, cPanel mailbox) is described step by step in
`hosting-lemgenda.md`.

## 1. One site for the game and the API (decision 1)

Session cookies only work when the game page and the API share a site. The two
exceptions since v0.99.0 are the other entries of `ALLOWED_ORIGINS`, GitHub Pages
and `http://localhost:5173`: there the cookie is `Partitioned`, which Chrome, Edge
and Firefox accept and Safari does not.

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

## 6. Pilot portraits

The portraits need a storage bucket for the pictures; the AI model and the
picture converter need no setup. R2 has to be switched on once in the
Cloudflare dashboard (Storage, R2). Create the bucket **before** the change is
merged to `main`, because the merge deploys the Worker, and a deploy without
the bucket fails (the Worker that is live then simply stays):

```text
npx wrangler r2 bucket create star-eater-portraits
```

If GitHub deploys the Worker, its API token needs the right to edit Workers R2
Storage and to use Workers AI besides the rights it has. By hand:

```text
npx wrangler d1 migrations apply leaderboard --remote
npx wrangler deploy
```

- **Cost:** the Worker counts 173 neurons a picture and stops at the 10,000
  free ones a day (`accounts/pilots.ts`). Other uses of Workers AI in the same
  account are not in that count. Compare it with the dashboard (AI, Workers AI)
  after the first day and correct `NEURONS_PER_PICTURE`.
- **Off switch:** remove the three bindings from `wrangler.toml` and deploy;
  the game shows the pixel creature again.

## 7. Folders for the pictures of beta testers

For each accepted tester, once:

1. In Google Drive make a folder with the nickname of the tester inside one
   folder for the whole test. Do not share that outer folder.
2. Share the folder of the tester with their Google address as **Editor** and
   leave "General access" on **Restricted**, so nobody else can open it. To put
   files in, the tester needs a Google account. If the address of the game
   account is not one, ask for it.
3. Copy the link and paste it in Staff tools, page Feedback, "Beta team", on the
   page of the tester. The tester sees it with the next survey and under "Report
   a problem".

Files named `star-eater-play-….json` are play recordings. Collect them in one
folder and turn them into training data as in `docs/training-bridge.md`, soon
after the version they were made with.

When the test ends, delete the folders and empty the bin of Google Drive.

## 8. Legal texts (decision 9)

The Terms and the Privacy Notice are `legal.html` and `legal-hr.html`. Since
v0.108.1 they name the owner and the contact address. Give them a new date with
every change of what is stored.
