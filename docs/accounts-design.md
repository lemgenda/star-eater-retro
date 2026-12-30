# Accounts, Roles, Saves and Statistics: Design

Status: all owner decisions in Section 14 accepted on 2026-12-11. Phases
A (foundations), B (sign-up and sign-in), C (profile), D (staff tools),
E (cloud progress), F (save and load tokens), G (statistics) and H
(ship colours) are built; see Section 15. Decision 5 was revised on
2026-12-12 so the Worker fits the Workers Free plan (Section 15.9).

## 1. Abstract

Star Eater Retro today has no accounts. Players type a name, progress lives
in the browser (`star-eater:v1:*` keys), and the shared leaderboard is a
Cloudflare Worker with a D1 (SQLite) database that issues anonymous run
tickets. This design adds email accounts with one-time login links,
passwords, profiles, roles with server-enforced rights, cloud saves,
statistics, achievements, daily streaks and ship colours, without breaking
anonymous play.

## 2. Current state and constraints

| Area          | Today                                                |
| ------------- | ---------------------------------------------------- |
| Hosting       | Static site (GitHub Pages), Worker API on its origin |
| Database      | D1: `runs` (tickets) and `scores`                    |
| Identity      | None; a free-text name per score                     |
| Progress      | Browser only: meta, hangar profile v3, settings      |
| Anti-abuse    | IP hash (salted), 20 tickets and scores per hour     |
| Game rules    | Run in the browser (client authoritative)            |

Two constraints shape everything below:

1. **The game runs in the browser.** The server never sees play, so any
   number the client reports (kills, bullets, tokens earned) can be forged.
   The server can only bound it: caps, plausibility per second of play,
   monotonic counters, rate limits. Statistics and saves are therefore
   "trusted enough for a hobby game", not proof. Leaderboard rules stay as
   they are; accounts do not make scores more trustworthy by themselves.
2. **Cross-site cookies are blocked** by Safari and, increasingly, Chrome.
   A session cookie from a `workers.dev` API is third-party for a
   `github.io` page and would fail. The game and the API must share one
   site (Decision 1).

## 3. Security principles

- **Server decides rights.** The client hides what a role cannot do, but
  every privileged action (saving, loading, spending tokens, admin tools,
  ranked submission) is checked by the Worker against the session.
- **Secrets are stored hashed.** Passwords with a slow KDF; login links,
  reset links and session ids as SHA-256 of 32 random bytes, so a database
  leak gives no usable token.
- **No account enumeration.** Registration, login-link and reset requests
  always answer "if the address is valid, we sent an email", with the same
  timing.
- **Short-lived, single-use links.** Login and reset links expire after
  15 minutes and are consumed on first use.
- **Sessions:** `HttpOnly; Secure; SameSite=Lax` cookie, 30-day sliding
  expiry, rotated on login and privilege change, revocable per device.
- **Other sites (v0.99.0; owner, 2026-12-28):** pages on GitHub Pages and the
  local dev server get the same cookie as `SameSite=None; Partitioned`: valid
  for that one site only. This changes point 2 of Section 2 for these two
  addresses. Each address has a session of its own. Safari keeps no such cookie.
- **CSRF:** `SameSite=Lax` plus an `Origin` check on every state-changing
  request (the Worker already has an origin allowlist).
- **Rate limits** per IP hash and per email hash on every email-sending
  and login route; progressive delay after failed passwords; no permanent
  lockout (it lets attackers lock out victims).
- **Least privilege for staff:** admins use a second factor (Decision 6);
  every staff action is written to an append-only audit log.
- **Data minimisation:** only what the features need; no real names, no
  birth dates, no location.

## 4. Identity flows

### 4.1 Registration

1. The form has one field, **email**, and one required checkbox:
   "Send me a one-time sign-in link to finish creating my account." Below
   it, links to the Terms and the Privacy Notice (Decision 9).
2. Client validation: `type="email"`, `autocomplete="email"`, max 254
   characters; the server validates again (syntax, length, normalised
   lowercase domain) and records the consent with its text version.
3. The server answers the same way whether or not the address exists. A
   new address gets a **setup link**; an existing one gets a normal
   sign-in link instead (no leak, no duplicate).

### 4.2 Account setup (first login link)

The link opens a setup page in a short "setup" session (15 minutes,
cannot play ranked or save). The player must:

- choose a **nickname** (the existing `NAME_PATTERN`, 3 to 12 characters,
  unique case-insensitively, passed through the name filter);
- set a **password** (at least 12 characters, no composition rules,
  checked against a breached-password list: Decision 5);
- optionally pick an **avatar**: an 8-bit avatar generated from a seed
  the player can reroll (no uploads: Decision 7);
- optionally fill **basic info**: country (from a list), preferred
  language, and whether to show their profile publicly.

Saving ends the setup session and sends the player to the login form,
as requested, so the first real session starts from a password login.

### 4.3 Login, forgot password, sign up

- The login form: email, password, "Forgot password?", and a "Sign up"
  link to the registration form.
- "Forgot password?" asks for the email and sends a reset link (same
  anti-enumeration answer). The link opens a set-new-password form;
  success revokes every other session.
- A login link ("email me a sign-in link") is offered as well, for
  players who forget passwords often; it reuses the same token table.

### 4.4 Other account actions

- Change email: confirm the new address by link, notify the old one.
- Change password: needs the current password; revokes other sessions.
- Sessions list: device, last seen, "sign out everywhere".
- Export my data (JSON) and delete my account (Section 11).

## 5. Roles and rights

Tourist is "not signed in". Pilot and Ace are the same role (`player`);
the tier follows from progress (`endless_unlocked`) or from the rank that
staff gave by hand (`given_rank`). Moderator is a suggested addition
(Section 13). A beta tester (role `tester`, since v0.110.0) has the rights and
at least the rank of an Ace; staff and banned players cannot be testers.

| Right                             | Tourist | Pilot | Ace | Mod | Admin |
| --------------------------------- | ------- | ----- | --- | --- | ----- |
| Play campaign                     | yes     | yes   | yes | yes | yes   |
| Play Survival                     | no      | yes   | yes | yes | yes   |
| Progress kept beyond this browser | no      | yes   | yes | yes | yes   |
| Ship base colour                  | no      | yes   | yes | yes | yes   |
| Ship decal colour                 | no      | yes   | yes | yes | yes   |
| Modern 2D style (`styleModern`)   | no      | yes   | yes | yes | yes   |
| Futuristic 3D (`styleFuturistic`) | no      | no    | yes | yes | yes   |
| Campaign autosave after a boss    | no      | yes   | yes | yes | yes   |
| Survival autosave after each boss | no      | no    | yes | yes | yes   |
| Save and load tokens, 5 slots     | no      | no    | yes | yes | yes   |
| Profile, badges, statistics       | no      | yes   | yes | yes | yes   |
| Give a rank by hand               | no      | no    | no  | yes | yes   |
| Hide scores, ban, unban           | no      | no    | no  | yes | yes   |
| Add, delete users, change roles   | no      | no    | no  | no  | yes   |
| Send password reset to any user   | no      | no    | no  | no  | yes   |
| Indestructible, Warp, Killer Ram  | no      | no    | no  | no  | yes   |

Notes:

- **Tourist** keeps today's behaviour: a nickname only,
  progress in this browser only. On sign-up the browser's progress can be
  imported once (Section 7.5). Survival needs an account (Decision 3), which the
  game and the Worker enforce since v0.67.0: a Tourist who wants to play it
  is asked to sign up or sign in.
- **Admin tools** are unlocked by the session, not by URL flags. Today
  `?invincible` and `?level=N` work only on the dev server; in production
  they become admin rights, set in **Staff tools** once the second
  factor is entered: Indestructible (a
  permanent shield), Warp (the warp key, `R` or `'`, opens a box for a
  level number and jumps to the start of that level) and Killer Ram
  (ramming an enemy or a boss destroys it). Any of them makes a practice
  run: never ranked, never saved, never counted in statistics. Only
  accounts with the `devTools` right see these options and the warp key.
- **Survival without the campaign** (v0.67.0; owner, 2026-12-24): every
  account may skip the campaign. Such a run opens without the bonus perk
  and does not finish the campaign in the saved progress, so it gives
  neither the Ace tier nor its other rights: only a campaign run earns
  them.
- **How Survival is closed to Tourists** (v0.67.0): `POST /v1/runs` with
  mode `endless` answers 401 without a session and binds the run to the
  account. `POST /v1/scores` asks for a session when an unbound run
  reached level 76. A build without a leaderboard address has no accounts
  and leaves Survival open.
- **Banned** accounts can still play as Tourists in their browser but
  cannot sign in; their scores are hidden.
- **Styles** (v0.47.0, decisions D-01 and D-14): Retro 8-bit is open
  to everyone and is the only style signed out. `STYLE_RIGHTS` and
  `permittedStyle` in `shared/accounts-contract.ts` give the rule both
  sides use: a style above the tier falls back to the highest one it
  permits. Section 15.10 has the details.

## 6. Saves

### 6.1 Autosave

- One autosave slot per mode (campaign, Survival) per account.
- Pilot: the campaign autosaves after each completed boss level, the mini
  bosses included (v0.123.0).
- Ace: the campaign (re-runs) autosaves after each boss level, and
  Survival after each big boss.
- Continuing from the autosave is free and unlimited, on any device.
- A continued run is a new leaderboard run that records the continue,
  like Survival continues do today (Decision 4).

### 6.2 Save and load tokens (Ace)

- Two new Survival collectables, **Save Token** and **Load Token**,
  rarity 5 (cooldown 190 s, recovery 2.8), eligible only while the
  account holds fewer than 5 of that token.
- Spending a Save Token writes the current run into one of **5 manual
  slots** (overwriting with confirmation). Spending a Load Token restores
  a slot. Tokens and slots belong to the account and persist.
- The server enforces the cap of 5 per token, and accepts a token gain
  only from a run with enough Survival play time for it (one token of
  each kind per 190 s of play at most), so forged gains stay small. The
  190 s is the token's spawn cooldown: `TOKEN_GAIN_SECONDS` in
  `shared/progress-contract.ts` reads it from the token's rarity in the
  data, so the two cannot drift.
- **Pilot Change Token** (v0.94.0; owner, 2026-12-27): rarity 9, in every mode
  and for every player with an account; an account holds at most one. It pays for
  a new pilot (Section 15.8).

### 6.3 Save format and conflicts

- A save is the serialisable world snapshot the game already needs for
  checkpoints (run state, arsenal, health pool, perks, spawn clocks, RNG
  state), stored as JSON with a `format` version and a size cap (64 KiB).
- Each slot has a `revision`; writes send the revision they replace and
  fail with 409 on conflict (two devices), so one device never silently
  overwrites the other.
- A save made on game version N loads only while its `format` is known;
  older formats are migrated like the hangar profile.
- Since v0.42.0 a player has one Survival run (game design spec,
  Section 20.2). The `auto-endless` slot and the manual slots hold
  snapshots of that run; loading one replaces the run, and the next
  level start stores it on the device too. Since
  v0.120.0 upgrades are not part of it: the hangar profile in
  `profiles.hangar_json` holds them all, component levels and the Alien
  Laser included, for every signed-in player.
- Since v0.43.0 snapshots are `format` 2: they add the run's ship
  component levels (spec Section 20.3). The game reads formats 1 and 2;
  a format 1 snapshot derives its levels from its hull and capacities.
  The Worker stores any format from 1 to 1,000 unchanged.
- Since v0.105.0 a snapshot holds `form`, how the last Survival levels went
  (spec Section 13.3). It is optional, so the format stays 2.
- The hangar wire schema (`shared/progress-contract.ts`) bounds the
  magazine and energy cell by their maximums in `data/arsenal.json`
  (1,000 and 5,000) and the ship values by the pools' own maximums in
  `data/endless.json`. Before v0.43.0 it capped the cell at 1,000 and the
  ship values at their gain over the start, so a fully grown ship could
  not sync.

## 7. Database

### 7.1 Overview

All tables live in the same D1 database as the leaderboard (one Worker,
one migration chain). Times are Unix milliseconds. Ids are UUIDs except
where noted.

### 7.2 Migration `0003_accounts.sql`

The migration file `server/leaderboard/migrations/0003_accounts.sql` is
the canonical schema. Its tables:

| Table                   | Holds                                         |
| ----------------------- | --------------------------------------------- |
| `users`                 | email (and its hash), nickname, password hash |
| `consents`              | what the player agreed to, text version, time |
| `email_tokens`          | hashed single-use setup, login, reset links   |
| `sessions`              | hashed session ids, kind, sliding expiry      |
| `profiles`              | avatar, ship colours, hangar, meta, tokens    |
| `saves`                 | autosave and 5 manual slots with revisions    |
| `stats`                 | per-account counters as key-value rows        |
| `play_sessions`         | active time per visit (longest session)       |
| `daily_logins`          | current and best daily streak                 |
| `user_achievements`     | earned badges and the 3 shown on the profile  |
| `bans`                  | reason, author, expiry, lift time             |
| `audit_log`             | every staff action                            |
| `nickname_reservations` | released nicknames held for 30 days           |
| `pilots`                | the pilot drawn by lot, day count (0017)      |
| `pilot_pictures`        | which picture belongs to which style (0017)   |
| `portrait_days`         | neurons spent on pictures each day (0017)     |
| `santa_runs`            | the Santa run of each player (0016, 0019)     |
| `auth_attempts`         | failed logins and sent emails, for limits     |

`runs` and `scores` gain a nullable `user_id`.

### 7.3 Why statistics are key-value rows

Weapons and skills keep growing (StarBlaster, Nose Beam, Ion Pulse, Star
Power, and more later). A `stats (user_id, key, value)` table adds a new
counter without a migration, mirrors the client's `MASTERY_COUNTERS`
registry, and a key registry in `shared/` (single source of truth) lists
the keys the server accepts with a per-second plausibility bound each.

### 7.4 Retention

- Expired email tokens and sessions: deleted by the existing daily cron.
- Deleted accounts: anonymised at once (email, nickname cleared; scores
  keep a "deleted pilot" label), rows removed after 30 days.
- Audit log: kept 2 years.

### 7.5 Import from the browser

On first sign-in on a device that has local progress (meta, hangar
profile), the game offers once to import it. The server takes the larger
value per counter and capacity, so importing never lowers anything.

## 8. Statistics, streaks and achievements

### 8.1 Tracked per account

| Key family | Examples                                    |
| ---------- | ------------------------------------------- |
| Weapon use | shots and hits per weapon, energy drawn     |
| Skills     | Ion Pulses fired, Star Power seconds        |
| Kills      | per weapon or cause, per enemy type, bosses |
| Survival   | damage taken, deaths, continues             |
| Pickups    | per collectable kind                        |
| Progress   | best level, sectors cleared, bosses beaten  |
| Time       | total active play, longest session          |

Hit and miss ratio per weapon is `hits / shots`, so both are counted.
Beams and auras have no misses; for them the profile shows damage dealt
per energy unit or per second instead.

The client sums events during play and sends deltas at the same moments
the hangar profile is saved today (level clear, boss defeated, badge,
game over), plus on page hide. The server adds deltas only within the
plausibility bound for the reported active time.

### 8.2 Daily login streak

A day counts when the player signs in or plays at least one minute. The
streak continues on consecutive days and resets after a missed day; the
best streak is kept. The day boundary is a single time zone (Decision 8).

### 8.3 Achievements

- Defined in `data/achievements.json` (id, icon, condition over stats,
  hidden or not), validated by Zod like the other data files.
- Each has an original 8-bit SVG badge under
  `assets/images/design/achievement-*.svg`.
- The server awards them when the stats it accepts meet the condition,
  so a forged client cannot award badges without forging stats too.
- The player picks up to 3 earned badges to show on the profile.
- Starter set: First Blood, Boss Breaker (each boss), StarHero (campaign
  won), Sharpshooter (90% StarBlaster accuracy over 500 shots), Beam
  Master (Dual Laser), Marathon (2 hours in one session), Regular
  (7-day streak), Veteran (30-day streak), Untouchable (a sector with no
  damage), Hoarder (5 save and 5 load tokens at once).

## 9. Profile page

- Header: avatar, nickname, tier (Pilot or Ace), up to 3 badges, joined
  date, streak.
- Statistics: kills, accuracy per weapon, time played, longest session,
  best level and score per mode, mastery progress (the Hangar tables).
- Edit form: nickname (with a change limit, Decision 10), avatar reroll,
  country, language, public or private, email, password, sessions, export,
  delete. The ship's look is edited in the Hangar, which opens from here.
- Public profiles are reachable from the leaderboard by nickname;
  private ones show only the nickname.

## 10. Ship colours

- The player ship is one tinted SVG today (`player-avatar`, gold
  `#dcc300`). A second sprite, `player-decal`, adds stripes and a nose
  emblem tinted with the decal colour and drawn over the hull.
- Colours come from a **curated palette** (about 12 base and 12 decal
  colours), not a free picker. Each passes 3:1 contrast against the
  arena background, and none matches an enemy colour, because colour
  tells the player what an enemy is (colour acts). The palette lives in
  `data/` with a test that checks both rules.
- Revised 2026-12-13 (v0.38.0): the palettes are the owner's own (10
  base and 8 decal colours: those of the owner's 20 and 20 that pass
  both rules), and each row also has a **Custom** option with a free
  colour picker. A custom colour is the player's own choice and is not
  checked against the rules; a custom hull below 3:1 contrast is drawn
  with a light outline so the ship stays visible.
- Revised 2026-12-24 (v0.59.0, owner): **colour wheels only**, in the Hangar.
  No predefined colours are offered; a palette id saved earlier keeps its exact
  colour. Modern also has a colour for each weapon and Futuristic an effect for
  each weapon (Section 15.8).
- Retro exposes one hull colour; the second colour of its ship is always
  white and its weapons keep fixed colours. It shares the chosen ship of
  Modern (`modernDesign`) since v0.74.0.
  Modern exposes independent hull and decal colours to Pilots and Aces.
  Futuristic exposes four fixed sprite-sheet designs to Aces; those designs
  are not recolourable. Tourists fly the gold Starfighter in Retro. The
  choices are stored in the profile and cached in the browser.

## 11. Privacy and compliance (EU, GDPR)

- **Lawful basis:** running the account is a contract; the sign-up link
  is part of it. The checkbox records that the player asked for it, with
  a versioned consent row. Marketing email, if ever wanted, needs its own
  unticked checkbox.
- **Age:** Croatia sets the digital consent age at 16. Sign-up asks the
  player to confirm they are 16 or older, or has a parent consent flow
  (Decision 9).
- **Rights:** export (JSON of every row about the player), correction
  (profile form), deletion (Section 7.4), and a contact address.
- **Cookies:** only the strictly necessary session cookie, so no consent
  banner is needed; no analytics or tracking cookies.
- **Email content:** transactional only; links point to the game's own
  domain; no tracking pixels.
- A Privacy Notice and Terms page in English and Croatian, linked from
  sign-up and the footer.

## 12. API (Worker, `/v1`)

| Method and path                 | Who        | Purpose                     |
| ------------------------------- | ---------- | --------------------------- |
| `POST /auth/register`           | anyone     | Email, consent, send link   |
| `POST /auth/link`               | anyone     | Consume a setup, login link |
| `POST /auth/setup`              | setup      | Nickname, password, profile |
| `POST /auth/login`              | anyone     | Email and password          |
| `POST /auth/login-link`         | anyone     | Email a sign-in link        |
| `POST /auth/forgot`             | anyone     | Send a reset link           |
| `POST /auth/reset`              | anyone     | New password from a link    |
| `POST /auth/logout`             | full       | End this or every session   |
| `GET /me`                       | full       | Account, tier, rights       |
| `GET /me/profile`               | full       | Own profile                 |
| `PATCH /me/profile`             | full       | Profile and ship colours    |
| `POST /me/password`             | full       | Change password             |
| `POST /me/email`                | full       | Send an email-change link   |
| `POST /auth/email-change`       | anyone     | Confirm a new address       |
| `GET /me/sessions`              | full       | Signed-in devices           |
| `DELETE /me/sessions/:id`       | full       | Sign one device out         |
| `GET /me/export`                | full       | Data export                 |
| `DELETE /me`                    | full       | Delete the account          |
| `GET, POST /me/progress`        | full       | Hangar and meta, merged     |
| `GET /me/saves`                 | tier       | Slots and tokens            |
| `PUT /me/saves/:slot`           | tier       | Write a save                |
| `POST /me/saves/:slot/resume`   | tier       | New run from a save         |
| `POST /me/tokens/gain`          | by token   | Report a token pickup       |
| `GET /me/stats`                 | full       | Stats, streak, badges       |
| `POST /me/stats`                | full       | Add stat deltas             |
| `PUT /me/achievements/showcase` | full       | Badges shown on the profile |
| `GET /me/avatar`                | full       | Pilot, try, token, pictures |
| `POST /me/avatar`               | full       | A new pilot, by lot         |
| `POST /me/avatar/pictures`      | full       | The pilot in another style  |
| `GET /me/avatar/pictures/:id`   | full       | One own picture (WebP)      |
| `GET /profiles/:nickname`       | anyone     | Public profile              |
| `GET /santa`                    | player     | Lives, skill, event board   |
| `POST /santa/runs`              | player     | Begin or go on with the run |
| `PUT /santa/runs`               | player     | Report Presents and lives   |
| `POST /santa/nick-token`        | player     | A nickname token was found  |
| `GET /me/mfa`                   | staff      | Second factor state         |
| `POST /me/mfa/enrol`            | staff      | Start authenticator setup   |
| `POST /me/mfa/confirm`          | staff      | First code, recovery codes  |
| `POST /me/mfa/verify`           | staff      | Unlock this session         |
| `GET /admin/users`              | mod, admin | Search users                |
| `GET /admin/users/:id`          | mod, admin | User, bans, recent scores   |
| `POST /admin/users/:id/ban`     | mod, admin | Ban with reason and expiry  |
| `POST /admin/users/:id/unban`   | mod, admin | Lift a ban                  |
| `PUT /admin/users/:id/rank`     | mod, admin | Give a rank, or none        |
| `POST /admin/scores/:id/hide`   | mod, admin | Hide or show one score      |
| `GET /admin/users/:id/profile`  | admin      | The whole profile           |
| `GET /admin/users/:id/pictures` | admin      | One portrait (`/:picture`)  |
| `POST /admin/users/:id/gift`    | admin      | Give one token              |
| `POST /admin/users`             | admin      | Invite by email             |
| `POST /admin/users/:id/reset`   | admin      | Send a reset email          |
| `PATCH /admin/users/:id`        | admin      | Change the role             |
| `DELETE /admin/users/:id`       | admin      | Delete a user               |
| `DELETE /admin/users/:id/mfa`   | admin      | Reset a lost second factor  |
| `GET /admin/audit`              | admin      | Latest 100 audit entries    |
| `POST /beta/applications`       | anyone     | Apply for the beta test     |
| `POST .../confirm`              | anyone     | Confirm with the email link |
| `POST .../withdraw`             | anyone     | Delete the application      |
| `POST /me/tester-notice`        | signed in  | The welcome was read        |
| `POST /me/reports`              | tester     | Report a problem            |
| `GET /me/surveys`               | tester     | The survey to ask now       |
| `POST /me/surveys/:id`          | tester     | Answer a survey, once       |
| `GET /admin/reports?status=`    | admin      | Problem reports, newest 100 |
| `POST /admin/reports/:id`       | admin      | Finish or reopen a report   |
| `GET /admin/testers`            | admin      | The beta team               |
| `GET /admin/surveys/:id`        | admin      | Counts of a survey          |
| `GET /admin/beta?list=`         | admin      | Applications, oldest first  |
| `GET /admin/beta/:id`           | admin      | One application             |
| `POST /admin/beta/:id/decision` | admin      | Accept, wait or reject      |
| `POST /admin/beta/:id/mail`     | admin      | Send the answer again       |
| `GET /game-setup`               | anyone     | Saved ship setup, or none   |
| `GET /admin/game-setups`        | admin      | Latest 20 saved versions    |
| `POST /admin/game-setups`       | admin      | Save a setup for the game   |
| `POST .../:id/restore`          | admin      | Bring a version back        |
| `GET /difficulty`               | anyone     | Published difficulty        |
| `GET /admin/difficulty`         | admin      | Latest 20 versions          |
| `POST /admin/difficulty`        | admin      | Publish a difficulty        |
| `POST .../:id/restore`          | admin      | Bring a version back        |

Request and response schemas go in `shared/accounts-contract.ts` (Zod),
next to the leaderboard contract, so client and Worker cannot drift.

## 13. Additions the request did not mention

1. **Moderator role**: bans and score hiding without full admin power,
   so the owner does not have to be the only moderator.
2. **Admin second factor** (passkey or TOTP) and an **audit log** of
   every staff action, visible to admins.
3. **Ban details**: reason, optional expiry, lift action, and the
   player's scores hidden while banned; an appeal contact address.
4. **Nickname rules**: unique, filtered, limited changes, old nickname
   reserved for 30 days so nobody can impersonate a known player.
5. **Leaderboard link**: scores from signed-in players carry `user_id`
   and show a verified mark; their nickname is the board name.
6. **Session management**: device list and sign out everywhere.
7. **Account deletion and export** (Section 11), required by GDPR.
8. **Email change** with confirmation on both addresses.
9. **Abuse limits** on every email-sending route, so the sign-up form
   cannot be used to spam strangers.
10. **Tourist import** of local progress on first sign-in.
11. **Admin cannot rank**: admin tools mark runs as practice, so the
    admin's own scores stay fair.
12. **Last admin protection**: the last admin cannot demote or delete
    themselves.

## 14. Owner decisions

**All ten recommendations were accepted on 2026-12-11.**

1. **Hosting on one site.** Move the game and the API under one domain
   (for example game on `stareater.example` and the Worker on
   `/api` of the same domain, via Cloudflare Pages or a Worker route).
   *Recommended:* yes, needed for session cookies. The alternative,
   tokens in browser storage, is weaker against cross-site scripting.
2. **Email provider.** Cloudflare Email Service, Resend or Postmark.
   *Recommended:* Resend or Postmark (simple HTTPS API, good delivery),
   with SPF, DKIM and DMARC on the domain.
3. **Survival needs an account.** *Recommended:* yes, as requested; a
   Tourist who wins the campaign is invited to sign up and keeps the
   unlock through the import.
4. **Continued runs on the leaderboard.** *Recommended:* a run continued
   from an autosave or a token slot is ranked like today's Survival
   continues (the `continues` column shows it); loading a manual slot
   counts as a continue.
5. **Password hashing and breach check.** Workers have no Argon2; PBKDF2
   at OWASP strength (600,000 SHA-256 iterations) needs the Workers Paid
   plan for CPU time. *Recommended:* Workers Paid with PBKDF2, plus the
   Pwned Passwords range API (only a 5-character hash prefix leaves the
   server). *Revised 2026-12-12:* the owner keeps Workers Free, so the
   stretching moved to the browser (Section 15.9).
6. **Admin second factor.** *Recommended:* passkeys (WebAuthn), with
   TOTP as a fallback.
7. **Avatars.** *Recommended:* generated 8-bit avatars only, no uploads,
   so there is nothing to moderate or store.
8. **Day boundary for streaks.** *Recommended:* Europe/Zagreb midnight
   for everyone (simple, fair, matches the owner's audience); the
   alternative is each player's own time zone, which can be gamed by
   changing it.
9. **Age and legal pages.** *Recommended:* a "16 or older" confirmation
   at sign-up, and owner-approved Terms and Privacy Notice texts (EN and
   HR) before launch.
10. **Nickname changes.** Decided (owner, 2026-12-26): a change costs a
    nickname token. An account holds at most one; one that holds none
    gets a token 30 days after its last change.

## 15. Implementation phases

Each phase is one pull request with tests, EN and HR docs and a changelog
entry, like the Survival evolution.

| Phase | Content                                                         |
| ----- | --------------------------------------------------------------- |
| A     | Same-site hosting, migration 0003, accounts contract, sessions  |
| B     | Registration, setup, login, forgot password, email sending      |
| C     | Profile page and form, avatars, sessions list, export, delete   |
| D     | Roles and rights, admin and moderator panel, audit log, bans    |
| E     | Cloud progress: hangar and meta sync, import, autosaves         |
| F     | Save and Load Tokens, 5 slots, conflicts                        |
| G     | Statistics, daily streak, achievements and badges               |
| H     | Ship base and decal colours, curated palette                    |

### 15.1 Phase A: foundations

- Migration `0003_accounts.sql` (Section 7.2) and
  `shared/accounts-contract.ts`: email, nickname and password rules,
  roles, tiers and the rights table (Section 5) as one source for the
  client and the Worker.
- Worker services with no public route yet: secrets (random tokens,
  SHA-256), PBKDF2 passwords, sessions (`__Host-session` cookie, sliding
  expiry, rotation, revoke), single-use email tokens, the audit log, and
  cleanup of expired tokens and sessions in the daily cron.
- Owner steps for decisions 1, 2 and 5 (domain, email provider, Workers
  Paid) are listed in `docs/accounts-setup.md`.

### 15.2 Phase B: sign-up and sign-in

- Routes `register`, `login-link`, `forgot`, `link`, `setup`, `login`,
  `reset`, `logout` and `GET /me` (Section 12), also under the `/api`
  prefix. They answer 503 `unavailable` until `APP_URL`, `EMAIL_FROM`
  and the `EMAIL_API_KEY` secret are set.
- Register, forgot and login-link give the same answer for every
  address. A new address gets a setup link, a known one a sign-in link.
  Unknown addresses at login are checked against a dummy hash, so the
  answer time does not reveal them either.
- Email through an `EmailSender` port with a Resend adapter; EN and HR
  plain-text templates; the secret travels in the URL fragment
  (`#auth=<purpose>:<secret>`), which the page removes on load.
- Limits: 3 emails per address and 10 per client per hour; after 5
  failed sign-ins in 15 minutes a delay of 30 seconds that doubles up to
  15 minutes. No permanent lockout.
- Setup checks the nickname filter, uniqueness, reservations and
  breached passwords (Pwned Passwords range API, 5-character prefix,
  skipped with a warning when unreachable), then ends the setup session
  so the player signs in with the new password.
- Reset revokes every session. CORS sends
  `access-control-allow-credentials` for the allowed origins.
- Client: sign-up, sign-in, forgot, setup and new-password as pages of one
  window (`#dlg-account`, v0.85.0), a message window, the account line on the
  title screen, EN and HR strings, and
  `legal.html` and `legal-hr.html` (drafts until v0.108.1).

### 15.3 Phase C: profile

- Profile window from the title screen, with the pages Pilot, Statistics, Badges,
  Footlocker (v0.94.0) and Account; the steps of Account (password, email, devices,
  deletion) are pages too. It holds: avatar, nickname, tier, join
  date and email; nickname (a change costs a nickname token, see below; the
  old one is reserved for 30 days), avatar reroll, country (ISO codes in `shared/countries.ts`,
  names from `Intl.DisplayNames`), email language and public or private.
- Generated 8-bit avatars: a 32-bit seed draws a mirrored 8x8 creature in
  two palette colours (`js/modules/accounts/avatar.ts`).
- Change password (current password required; other sessions end; a
  notice email without links) and change email (current password; a link
  to the new address; the old one is told once it changes; a taken
  address gets no link but the same answer).
- Signed-in devices with "sign out" per device and everywhere; devices are
  listed by a 16-character public id, never the cookie.
- Export: every row about the account as JSON, without password, session,
  link or email hashes.
- Delete: password plus a confirmation tick. Personal rows go at once,
  email and nickname are cleared, scores keep the name `DeletedPilot`,
  and the daily cron removes the account row after 30 days. An admin
  cannot delete their own account, which also protects the last admin.
- The first entry of a board carries the rank of its player for the name tag in
  the top bar (`pilotRank`, v0.63.0). The account is found by nickname; a
  private profile shows Pilot at most, a name without an account Rookie.
- Public profile by nickname: private profiles show only the nickname.
- Re-entering a password counts towards the sign-in failure delay.
- **Nickname token (v0.81.0):** `users.nick_token` holds a collected one;
  the monthly one is not stored but follows from `nickname_changed_at`
  (`nextNickTokenAt` in `accounts/nick-token.ts`). The rename and the token
  are one conditional `UPDATE`, so a refused rename costs nothing. Without a
  token the answer is 409 `noToken` with the seconds until the next one.

### 15.4 Phase D: staff tools

- Migration `0004_staff.sql`: `staff_mfa`, `mfa_recovery` and
  `sessions.mfa_at`. Every `/admin` route needs the right (Section 5)
  and a session that passed the second factor, else 401 `mfaRequired`.
- Second factor (decision 6): TOTP (RFC 6238, SHA-1, 6 digits, 30-second
  steps, one step of drift) with 8 single-use recovery codes. The secret
  is stored encrypted with AES-GCM under the `MFA_KEY` Worker secret; a
  code step is used once. Staff routes answer 503 while `MFA_KEY` is
  unset. Passkeys (WebAuthn) are a later addition.
- Bans: reason (3 to 200 characters) and 1 to 365 days or permanent.
  A ban ends every session and hides the player's shown scores; lifting
  it, by hand or by the daily cron after expiry, shows only those again.
  A banned player who signs in with the right password sees the reason
  and end date; a wrong password gets the usual answer.
- Moderators act on players only; admins also on moderators, never on
  another admin or themselves. Nobody changes their own role, so the
  last admin always stays. A role change ends the target's sessions;
  a demotion to player removes the second factor.
- Ranks by hand (v0.80.0; owner, 2026-12-26): moderators and admins set a
  player to Pilot, Ace, Elite Ace or Veteran, with the limits of a ban.
  `given_rank` takes the place of the earned rank: from Ace up it gives the
  rights of an Ace and the bonus perk in Survival, and Pilot takes them away
  while it is set. Progress is never changed, so Automatic (`null`) brings
  the earned rank back. There is no Rookie: that is a player without an
  account. A private profile shows Pilot at most, as before. The game reads
  the rank when it opens or the player signs in.
- Tokens as gifts (v0.96.0; owner, 2026-12-27): admins give a Save, Load,
  Nickname or Pilot Change Token, one with each request, with the limits of a
  ban. A player never holds more than `ACCOUNT_TOKEN_MAX`
  (`shared/account-tokens.ts`); beyond it the answer is 409 `conflict` and
  nothing changes. Each gift is audited as `token-gift`. Only admins see how
  many tokens a player holds. A Save or Load Token works from the rank of Ace.
  Since v0.99.0 (owner, 2026-12-28) an admin may also give tokens to their own
  account, the only staff action allowed there; other admins get none.
- Admins invite by email (a setup link; the invitee gives the sign-up
  consents in the setup form), send reset links, delete non-admin
  accounts, reset a lost second factor and read the audit log. Every
  staff action is audited.
- The ship sandbox (since v0.79.0): an entry below the tabs of Staff tools
  (v0.96.0), for moderators and admins, in a new tab. The page holds no secrets,
  so its address is not protected. Saving from it for every player (v0.80.0,
  `game_setups`, migration `0015_game_setups.sql`) needs the `devTools` right
  and the second factor, is audited, and never changes or deletes an older
  version (`docs/architecture/ship-workbench.md`).
- The difficulty panel of Survival (since v0.108.0, `sandbox/difficulty.html`)
  works the same way: rows in `difficulty_presets` (migration
  `0020_difficulty_presets.sql`) are never changed, and publishing needs the
  `devTools` right and the second factor and is audited. The numbers and their
  limits are `shared/difficulty-settings.ts`. A run under way asks after each
  cleared level. "Test here" opens a tab that starts a practice run with the
  settings on show at the level asked for, with Warp; only an admin gets it.
- Admin test runs: Indestructible, Warp and Killer Ram in Staff tools
  (since v0.64.0), shown to admins after the second factor and applied
  from the next run. Warp's key opens a level box during
  the run. Such runs are practice runs, never ranked or saved.

### 15.5 Phase E: cloud progress

- Migration `0005_cloud_progress.sql`: `runs.credit_s` and `runs.loads`,
  and the checked facts of each save (level, score, bosses, play time,
  continues, loads) next to its snapshot.
- Progress: `POST /me/progress` merges the hangar profile and campaign
  meta, taking the larger value per counter and capacity and the union of
  badges, and answers the result; ship upgrades are bounded by the pools'
  maximums in `data/endless.json`. A finished campaign makes the account
  an Ace. Mastery counters now live in `shared/progress-contract.ts` for
  the game and the Worker.
- Import: the first sign-in on a device with local progress asks once
  whether to add it to the account. After a no, that device keeps its own
  progress for the account and does not sync. Since v0.120.0 another account
  on the device has progress of its own, and `GET /me` answers the `id` that
  tells them apart.
- Autosaves: one slot per mode (`auto-campaign` for Pilots and up,
  `auto-endless` for Aces), written when the level after a boss
  level starts (after the perk choice). The snapshot holds what
  carries between levels: score, rewards, arsenal, ship pools, perks,
  mastery and spawn clocks. Every write is checked like a finished run so
  far against the run ticket and names the revision it replaces (409 on
  conflict).
- Continuing: the game mode on the start screen offers "continue from level N",
  free of charge. The Worker
  issues a new run ticket bound to the player, with the save's play time
  credited, and the game rebuilds the run with a new seed; the load counts
  as a continue (decision 4). A campaign run may report continues only up
  to the saves it loaded. A run bound to an account keeps `user_id` on its
  score, so bans hide it.
- Manual slots and Save and Load Tokens remain for phase F.

### 15.6 Phase F: save and load tokens

- Migration `0006_save_tokens.sql`: `runs.save_gains` and
  `runs.load_gains` count the tokens each run reported, and `saves.mode`
  records the mode a saved run started in, since a manual slot holds
  either mode.
- Pickups: **Save Token** and **Load Token** join the Survival spawn table
  at rarity 5. They roll only in a ranked online run of a signed-in Ace
  and only while the account holds fewer than 5 of that token
  (`world.run.tokens`). A pickup raises `token:collected`; the game
  reports it with `POST /me/tokens/gain`, and the Worker accepts at most
  one gain of each kind per `TOKEN_GAIN_SECONDS` (the token's spawn
  cooldown, 190 s) of the run's play time, capped by the
  ticket's elapsed time, and never above 5 held. A continued run brings its
  old play time along, so all runs of a player in the last 24 hours together
  gain at most one more than the time since the first of them holds
  (v0.128.8).
- Manual slots: `manual-1` to `manual-5` for Aces. Every level start of
  a ranked run is a save point (after any perk choice). Save game in the
  pause menu spends a Save Token and writes that point into the first free
  slot without asking. With all five taken, the player picks the one to
  overwrite, the oldest chosen beforehand (owner, 2026-12-26). A write that
  loses a revision race gives the token back. "Load a saved game" under a game
  mode on the start screen spends a Load Token and continues the slot like an
  autosave (a new run ticket with the save's play time credited).
- Spending is a guarded decrement on `profiles`, so two devices never
  spend the same token. `GET /me/saves` answers the slots and the tokens
  (zero below Ace).

### 15.7 Phase G: statistics, streak and achievements

- Stats: `shared/stats-contract.ts` lists every stat family with its
  most growth per second of active play. The game sums kills (per
  cause), StarBlaster shots and hits, Nose Beam energy, Ion Pulses, Star
  Power seconds, damage, lives lost, levels, sectors (and flawless
  ones), campaign wins, pickups per kind and bosses per boss, and, per
  mode, collectables spawned, collected, expired and removed and perks
  picked (v0.34.0; the unprefixed keys stay for the achievements and
  older game versions). It reports deltas on level clear, boss defeat,
  mastery badge, game over, victory and page hide. Active time is the
  run's own play time.
- Plausibility: each page load is one play session. Its first report
  opens it; later reports may claim only as much active time as wall
  time has passed, and each delta at most `rate * (activeS + 5)`.
  Longest session is the largest session's active time.
- Streak: signing in (`GET /me/stats`) or reporting play counts the day
  in Europe/Zagreb (decision 8); a missed day resets the streak and the
  best is kept.
- Achievements: `data/achievements.json` (validated in the shared
  contract) with conditions over stats, accuracy ratios, the best
  streak, the longest session or held tokens. The Worker awards them
  after stats, a streak day or a token gain; each has an original
  8-bit badge `assets/images/design/achievement-*.svg`.
- Profile: the profile dialog shows the streak, the main numbers and every
  achievement (hidden ones masked until earned) and saves up to 3 shown badges;
  pressing an earned badge shows or hides it. A public profile adds kills, play
  time, bosses, the streak and the shown badges.
- Age group and gender (v0.118.0, `shared/player-about.ts`) are optional and for
  players of at least 18. Others see them only while the profile is public and
  `profiles.show_about` is 1; "View full profile" of the Staff tools shows them.

### 15.8 Phase H: ship colours

- Palette: `data/ship-colours.json` holds 10 base and 8 decal colours,
  read through `shared/ship-colours.ts` by the game and the Worker. A
  test checks that each has at least 3:1 contrast against the arena
  background and stays at least 80 apart (RGB distance) from every
  enemy colour in `data/enemies.json`.
- Profile: `shipBase` and `shipDecal` (palette ids, null for the gold
  ship and no decal) in `GET` and `PATCH /me/profile`. Retro uses only
  `shipBase`; Modern uses both. Both require the Pilot-level colour
  rights; the decal field is hidden outside Modern. An id that leaves
  the palette reads as the default.
- Custom colours (v0.38.0): `shipBaseCustom` and `shipDecalCustom`
  (lower-case `#rrggbb`, null when unset) in `GET` and
  `PATCH /me/profile`, with the same rights. A custom colour is stored
  in the same column as the palette id (`ship_base`, `ship_decal`), so
  no migration was needed; one sent with an id wins. Older clients
  ignore the new fields and read a custom colour as the default.
- Drawing: the hull sprite is tinted with the base colour and a new
  `player-decal` sprite (fuselage stripe, nose chevron, wing bars) is
  drawn over it in the decal colour. The choice is cached in the browser
  (`star-eater:v1:ship-look`) after sign-in and every profile load or
  save; signed out, the ship is gold. A custom hull below 3:1 contrast
  on the arena gets a light outline (`needsOutline`).
- Signed in, the Hangar is one window in every style since v0.74.0
  (`js/modules/ui/hangar-bay.ts`): arrows change the ship, and one button saves
  everything. The choices follow the style: Retro shows four ships and the hull
  wheel; Modern the same ships (and Santa in season) with hull, decal or none,
  and three weapon wheels (`js/modules/ui/hangar-drawn.ts`); Futuristic its own
  ships and three lists of weapon effects
  (`js/modules/ui/hangar-futuristic.ts`). Signed out, the Hangar opens from the
  start screen and shows an invitation and the list of values. The Futuristic
  design is stored as `futuristicDesign` in `profiles.futuristic_design`
  (migration `0010_futuristic_ship_design.sql`), accepts `white`, `black`,
  `blue` or `cherry`, and requires Ace access.
- Modern ship (v0.70.0): `modernDesign` is one of `starfighter`, `battlestar`,
  `scout` and `interceptor` (`MODERN_SHIP_DESIGN_IDS` in
  `shared/ship-designs.ts`) or null for the first, needs `styleModern`, and is
  stored in `profiles.modern_design` (migration `0013_modern_ship_design.sql`,
  one nullable column). Santa stays in `futuristicDesign` for both styles. A
  Worker without the migration ignores the field.
- Weapon look (v0.59.0, `shared/weapon-loadout.ts`): `weaponColours` (a
  `#rrggbb` colour or null for each of `blaster`, `beam` and `ion`; null follows
  the decal) needs `styleModern`, and `weaponEffects` needs `styleFuturistic`.
  Both are JSON in `profiles.weapon_colours` and `profiles.weapon_effects`
  (migration `0012_weapon_loadout.sql`, two nullable columns). A stored effect
  that is no longer offered reads as no choice. The look never changes damage,
  range or hit areas.
- Effects enemies use are not offered. A free weapon colour that is close to
  enemy fire is allowed, with a warning.
- The Santa ship has a fixed loadout (`SANTA_WEAPONS`), which the form does not
  offer to change. The player's own choice returns after the season.

### 15.10 Presentation style (v0.47.0)

- Rights: `styleModern` (Pilot and up) and `styleFuturistic` (Ace and
  up); Retro needs none (`STYLE_RIGHTS`).
- Device: `visualStyle` in the settings (`star-eater:v1:settings`),
  default `retro`; a missing or unknown value reads as the default.
- Profile: `visualStyle` (a style id, or null for no choice) in `GET`
  and `PATCH /me/profile`, stored in `profiles.visual_style`
  (migration `0009_visual_style.sql`). `PATCH` refuses a style above the
  tier with 403; `GET` reads an unknown id as null. Older clients ignore
  the field; the data export includes the column.
- The game (`js/modules/app/style-presenter.ts`) wants the profile's
  choice when signed in and set, else the device's, and checks it
  against the tier at start, on every sign-in, sign-out and profile load,
  and on every change. A lost right falls back to the highest permitted
  style and logs `style.fallback` at info level; the stored choice is
  kept, so it returns when the right does.
- The profile lists the three styles beside the hangar button (since
  v0.64.0; before, Settings did). A locked style is disabled, and a line
  under the list, linked with `aria-describedby`, says how Futuristic
  unlocks. Signed out there is no profile and no choice: Retro.
- The profile has no language choice (since v0.64.0). The account's
  `locale`, the language of its emails, follows the language chosen in
  Settings, on a change and on the next profile load. On a device where no
  language was chosen, the game follows the account's (since v0.93.0,
  `accounts/account-locale.ts`).

- **Pilot portraits (v0.92.0):** `routes/pilot.ts` with the contract
  `shared/pilot-contract.ts`. A new pilot is drawn from
  `data/pilot-traits.json` and kept as words (`pilots.words`), so it stays the
  same person in every style; one a day (UTC). The player sends only the
  style, which must be within the tier. With `profiles.portrait_about` at 1
  (v0.118.0, off by default) the age group and gender of the profile take the
  place of the drawn ones, and the pilot is a human, a cyborg or an alien. While
  one of them is missing, three in four pilots are robots or aliens (`race`).
  - One claim per player (`busy_until`, 60 s) lets one picture be made at a
    time. The day's neurons are taken off before the model is asked and are not
    given back; the try is counted only when the picture is stored.
  - Pictures are in the R2 bucket `star-eater-portraits` under
    `<user id>/<picture id>.webp`, handed out to their owner only. A new pilot
    and the deletion of the account take them away; the data export holds them.
  - **Pilot Change Token (v0.94.0):** migration `0018_pilot_tokens.sql` adds
    `profiles.pilot_tokens` (0 or 1), which starts at 1 for new and existing
    accounts, and `runs.pilot_gains`. A new pilot without a token is refused
    with 409 `noToken` before a neuron is spent. The token, the try and the
    pilot are written in one batch, so a picture that fails costs the player
    nothing. The same pilot in another style needs no token.
  - A press on the picture shows it on the whole green screen (`#portrait-page`).
  - The Footlocker (`js/modules/ui/footlocker.ts`) shows `tokens` of
    `GET /me/profile`; from a Worker that does not send them the page stays away.
  - The generated creature of `avatar_seed` stays for everyone without a pilot
    and whenever the services are missing or used up.

### 15.9 Revision: password proofs for Workers Free

- The browser fetches the account's salt from `POST /auth/salt` (by
  email, reset link or session; an unknown email gets a stable made-up
  salt), runs PBKDF2-HMAC-SHA256 at 600,000 iterations and sends only
  the 32-byte result, the proof (`shared/password-proof.ts`).
- The Worker stores `pbkdf2-sha256$1000$salt$hash` of the proof, which
  fits the 10 ms CPU limit of Workers Free. A stolen database still
  costs the full 600,000 iterations per guess, per account.
- The salt is per account (`users.password_salt`, migration 0008) and
  independent of the email, so an email change keeps the password.
  Migration 0008 clears hashes made from raw passwords.
- The length rule and the Pwned Passwords check run in the browser; the
  page connects to `api.pwnedpasswords.com` with a 5-character prefix
  of the password's SHA-1.

### 15.11 Beta test (v0.110.0)

- `beta.html` and `beta-hr.html` hold the application; its choices and limits
  are `shared/beta-contract.ts`. On a phone the form is eight cards. Testers are
  at least 18 years old and agree to send screenshots or screen recordings of the
  game when asked (v0.121.0).
- **Pictures** (v0.121.0). Each survey wishes for a picture and a recording that
  fit its stage (`js/modules/ui/picture-wishes.ts`); "Report a problem" shows the
  wishes of the latest survey reached (`stage` in `GET /me/surveys`). They go to
  a folder on Google Drive that an admin shares by hand and pastes on the page of
  the tester (`POST /admin/testers/:id/uploads`, `users.uploads_url`, migration
  0026). Only the address of a Drive folder is taken (`shared/uploads-url.ts`).
- **Play recordings** (v0.122.0). `PlayRecorder` keeps the controls of the run of
  a tester or a member of staff on the device, up to 30 minutes. The player saves
  them as a file (`#pause-recording`, `#over-recording`). Nothing is sent to the
  Worker. The surveys "bosses" and "staying" ask for one.
- An application counts only after the link in the first email (24 hours). The
  answers of the page are the same whether or not an address has an account.
- Admins read and decide in Staff tools, page Applications, after the second
  factor, and every decision is audited. Age group and gender stay hidden until
  the decision. Two admins cannot both decide.
- An accepted applicant without an account gets a link to choose a password
  (7 days), and the nickname is held for that address until then. A player with
  an account keeps it and its nickname, and reads the news in an email and once
  in the game (`users.tester_notice`).
- The role is `users.tester_since` beside the role `player`, so the table of
  accounts was not rebuilt (migration `0021_beta_test.sql`). A rank that is
  higher than Ace, earned or given, stays.
- Deleted by the daily cleanup: unconfirmed applications after 24 hours,
  rejected ones after 30 days, those on the waiting list after 182 days.
  Withdrawing deletes at once and ends the role.

### 15.12 Announcements and player inbox (v0.136.0)

- Migration `0027_messages.sql` adds `messages` and `message_reads`. Shared
  schemas and targeting rules live in `shared/messages-contract.ts`.
- Admins post announcements from Staff tools (`#staff-tab-messages`,
  `POST /admin/messages`) targeting roles (`ROLES`), ranks (`GIVEN_RANKS`), or
  both (`targetMatch`: `'all'` for AND, `'any'` for OR), with optional Croatian
  text (defaults to English), `pinned` startup display, optional scheduled
  `publishAt` (hidden until `publish_at <= now`), and optional expiry in days
  (1 to 365, measured from `publishAt` when set in the future). Admins list
  messages with read counts (`GET /admin/messages`) and archive them
  (`POST /admin/messages/:id/archive`).
- `.github/workflows/daily-beta-report.yml` runs at `00:05 UTC` daily (and via
  `workflow_dispatch`). `scripts/daily-beta-report.ts` extracts the previous UTC
  day's `[FEAT]` and `[PATHOLOGY-...]` changelog entries (falling back to `git`
  commit subjects), generates a deterministic UUID, and writes an idempotent
  `INSERT OR IGNORE` SQL file executed with `wrangler d1 execute` targeting
  `["tester"]`.
- Admins send direct messages from a player's detail page (`#staff-dm-open`,
  `POST /admin/messages` with `kind: 'direct'`). Marking an open feedback report
  as finished (`POST /admin/reports/:id` with `status: 'done'`) also sends the
  reporter a direct inbox message naming the resolving game `version` and
  deployment timestamp (`deployedAt`, defaulting to now).
- Signed-in players with the `profile` right read their inbox in Profile
  (`#profile-tab-messages`, `GET /me/messages`) and mark items read
  (`POST /me/messages/:id/read`). The newest unread pinned announcement is
  shown once on startup and marked read when dismissed.
- Data export (`GET /me/export`) includes `directMessages` and `messageReads`.
  Account deletion removes `message_reads` and direct messages sent to the
  account; the daily purge clears `messages.created_by`.
- Audit actions: `announcement-created`, `message-sent`, `message-archived`.
- Every account has a sign for its role beside the rank
  (`js/modules/ui/pilot-tag.ts`). The record holder shows it only with a public
  profile. The achievement `testPilot` stays when the test ends.

### 15.12 Problem reports and surveys (v0.112.0)

- `shared/tester-contract.ts` holds the kinds of a report, the questions and
  every limit. A tester sends at most 20 reports within a day.
- "Report a problem" stands in the pause window of a tester. Mode, level, score,
  play time, style, version, window size and browser go with the report.
- A survey is due after 1, 6, 12, 24, 48 and 100 hours of play since the account
  became a tester's (`play_sessions.active_s`). It opens on the start screen,
  never in play or over another window. "Later" brings it back on the next
  visit.
- The daily job notes what became due and sends one email after three days
  without an answer (`server/leaderboard/src/accounts/survey-reminders.ts`).
- Admins read both in Staff tools, page Feedback, after the second factor. The
  results of a survey carry no names.
- The beta team is on the same page: play time as a tester, accuracy, best level,
  surveys, reports, and the skill from 1 to 5 beside the one in the application.
  The skill is the `form` of the latest saved run of Survival in five steps, once
  three levels of Survival are cleared (`skillOf`).
- **Test ships** (v0.121.0). In the hangar a tester sets every part and weapon
  to a level from 1 to 10 (`#test-ship`, `js/modules/app/test-ship.ts`); admins
  may too. They open after 6 hours of play as a tester (`TEST_SHIP_HOURS`):
  `unlockTestShips` runs with each `POST /me/stats` and in the daily job, sets
  `users.test_ships` (migration 0025) and sends one email on how to use them.
  `testShips` in `GET /me` tells the game. The choice lasts while the page is
  open. Survival then starts a practice run (`fitLentShip`) beside the tester's
  own run. Of its statistics only the play time counts for the player.
- `stats` keys `testShip.<level>.<count>` (`shared/test-ships.ts`) hold runs, play
  time, levels, bosses and lost ships by level; 0 is the own ship. "Test ships"
  on the page Feedback sums them and saves a table. `endTest` deletes them.
- Reports, answers and reminders are part of "Download my data" and leave with
  the account.
- "End the test" (`POST /admin/testers/end`, admins, after the second factor)
  sets `user_id` of reports and answers to null, deletes reminders and accepted
  applications, gives `testPilot` to testers who have not got it yet, and ends
  the role. The rank stays. The staff log keeps the number of testers.
