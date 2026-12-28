# Hosting on lemgenda.hr

The game is served by the cPanel site at
`https://lemgenda.hr/merry-fucking-xmas/`. The API stays a Cloudflare
Worker with its D1 database and answers on the same site at
`https://lemgenda.hr/merry-fucking-xmas/api/`, so the session cookie is
first-party (accounts decision 1). Mail goes out from the cPanel mailbox
`star.eater@lemgenda.hr` over SMTP.

Run every `npx wrangler` command from the `server/leaderboard` folder.

The site redirects `lemgenda.hr` to `www.lemgenda.hr`, so the game runs
on `https://www.lemgenda.hr/merry-fucking-xmas/`. Both hosts are allowed
in `ALLOWED_ORIGINS`; both are one site, so the session cookie works.

Since v0.99.0 accounts, saves and scores also work from the copy on GitHub Pages
and from `npm run dev`, with a cookie for each of those sites
(`accounts-setup.md`, Section 1). Links in emails always open lemgenda.hr.

## 1. What changes for the rest of lemgenda.hr

- Only the DNS moves to Cloudflare. The website, the mailboxes and cPanel
  stay at the host; Cloudflare passes requests through to them.
- Cloudflare handles exactly one path itself:
  `lemgenda.hr/merry-fucking-xmas/api/*`. Every other URL reaches the
  cPanel site as before.
- The game is copied only into `public_html/merry-fucking-xmas/`.
- The session cookie is sent only to `/merry-fucking-xmas/api`, never to
  the other pages of the site.
- To undo everything, set the nameservers back at the registrar.

## 2. Move the DNS to Cloudflare without downtime

1. In cPanel, open **Zone Editor** and keep the list of records open.
2. In Cloudflare, choose **Add a domain**, enter `lemgenda.hr` and pick
   the Free plan. Cloudflare imports the records it finds.
3. Compare both lists and add every record Cloudflare missed: `A`,
   `AAAA`, `CNAME`, all `MX`, and every `TXT` (SPF, DKIM, DMARC), plus
   `mail`, `webmail`, `cpanel`, `ftp` and `autodiscover` if they exist.
4. Set the proxy status:
   - proxied (orange): `lemgenda.hr` and `www` only;
   - DNS only (grey): everything else, above all every mail record and
     `mail.lemgenda.hr`. Mail must never be proxied.
5. In cPanel **SSL/TLS Status**, check that `lemgenda.hr` has a valid
   certificate. Then set Cloudflare **SSL/TLS** to **Full (strict)**.
   Do not use Flexible: with the site's own HTTPS redirect it loops.
6. At the registrar of `lemgenda.hr`, replace the nameservers with the
   two Cloudflare shows. Both sides hold the same records, so the site
   and mail keep working while the change spreads.
7. Wait until Cloudflare marks the domain **Active**, then open the site
   and send and receive a test mail.

## 3. Mailbox for outgoing mail

1. In cPanel **Email Accounts**, create `star.eater@lemgenda.hr` with a
   long random password.
2. Open **Connect Devices** for it and note the outgoing server for SSL
   on port 465. If it is not `mail.lemgenda.hr`, put the shown host in
   `SMTP_HOST` in `server/leaderboard/wrangler.toml`.
3. In **Email Deliverability**, make sure SPF and DKIM are valid, and that
   the same records exist in Cloudflare DNS.

## 4. Worker

1. The Workers Free plan is enough: the browser does the costly
   password stretching (`accounts-design.md` Section 15.9).
2. Apply the database migrations:

   ```text
   npx wrangler d1 migrations apply leaderboard --remote
   ```

3. Store the secrets; each command asks for the value:

   ```text
   npx wrangler secret put SMTP_PASSWORD
   npx wrangler secret put MFA_KEY
   ```

   `SMTP_PASSWORD` is the mailbox password. `MFA_KEY` is made as in
   `accounts-setup.md` section 5.
4. Deploy with `npx wrangler deploy`, or merge to `main` (the
   deploy-leaderboard workflow, which runs `npm run check` before it
   migrates and deploys). The route in `wrangler.toml` needs the
   domain active on Cloudflare, so deploy after section 2.
5. Check that this answers with JSON:
   `https://lemgenda.hr/merry-fucking-xmas/api/v1/boards/campaign`.

## 5. Game files through cPanel Git Version Control

cPanel only clones and copies; it cannot build the TypeScript game. The
`deploy-cpanel` workflow builds it on every push to `main` and commits
the result to the `deploy` branch, which cPanel pulls.

1. On GitHub, open **Settings**, **Secrets and variables**, **Actions**,
   **Variables**, and add `SITE_API_URL` with the value
   `https://lemgenda.hr/merry-fucking-xmas/api`, and `SITE_URL` with
   `https://lemgenda.hr/merry-fucking-xmas/`. Both deploy workflows build
   with `SITE_URL`, so the canonical, `hreflang` and Open Graph URLs of the
   GitHub Pages copy also point at this site, and `sitemap.xml` lists its
   pages. Submit that sitemap in Google Search Console and Bing Webmaster
   Tools.
2. Crawlers read `robots.txt` only at the domain root, so it belongs to
   the main site, not to this build. In cPanel **File Manager**, open
   `public_html/robots.txt` (create it if it is missing, with the two
   lines `User-agent: *` and `Allow: /`) and add this line, which may
   point into the game's folder:

   ```text
   Sitemap: https://lemgenda.hr/merry-fucking-xmas/sitemap.xml
   ```

   Keep any `Disallow` lines off `/merry-fucking-xmas/`.
3. In **Actions**, run **Build game for cPanel** once. It creates the
   `deploy` branch.
4. In cPanel **Git Version Control**, choose **Create**:
   - Clone URL: `https://github.com/lemgenda/star-eater-retro.git`;
   - Repository Path: `repositories/star-eater-retro` (outside
     `public_html`).
5. Under **Manage**, set the checked-out branch to `deploy`.
6. Under **Pull or Deploy**, choose **Deploy HEAD Commit**. The
   `.cpanel.yml` in the branch copies the files into
   `public_html/merry-fucking-xmas/`.
7. For later releases choose **Update from Remote**, then **Deploy HEAD
   Commit**. To do this automatically, add a cPanel **Cron Job** every
   15 minutes with this command. The script pulls the branch and copies
   the files only when a new build arrived:

   ```text
   sh "$HOME/repositories/star-eater-retro/update.sh"
   ```

If the document root of `lemgenda.hr` is not `public_html`, change
`DEPLOYPATH` in `deploy/cpanel.yml`.

The build also carries a `.htaccess` (`deploy/htaccess`) for the game
folder: the site's own rules strip `.html` from addresses, which would
loop on `index.html`, so the folder turns rewriting off. It also sets how
long browsers keep files: never the pages, and for a year the sounds.

## 6. First admin

1. Open the game, choose **Sign in**, then **Create account**, and finish
   sign-up with the mailed link.
2. Make the account admin by nickname. Pass this statement as the
   `--command` value of `npx wrangler d1 execute leaderboard --remote`:

   ```sql
   UPDATE users SET role = 'admin' WHERE nickname = 'LemGenda'
   ```

3. Sign out and in again, open **Staff tools** and set up the
   authenticator app.
