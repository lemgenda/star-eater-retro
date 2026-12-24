# Santa Season 2026/27: Event Design

Status on 2026-12-24: **planned, not built.** The game has the seasonal Santa
ship only (`shared/seasonal-ships.ts`). The dates and Present rarities below
are in `shared/santa-season-2026.ts`, which no game code uses yet. The text was
saved from draft PR #173. The six decisions at the end belong to the owner;
nothing here is approved for release until they are answered.

## Event calendar

All event boundaries use **Europe/Zagreb** local time. The event starts at 00:00
on 15 December 2026 and ends at 23:59 on 15 January 2027 (represented internally
as the exclusive boundary 16 January 00:00).

Santa Sled is the event ship used **inside Santa Adventure**. It is not a
separate mode or separate experience. Santa Adventure is a dedicated
Survival-derived event run with its own score and highscore board.

## Entry and participation

- On game start during the event, show a seasonal greeting/modal with a short
  welcome.
- Offer Santa Adventure in Modern or Futuristic style.
- An unauthenticated player may view the invitation, but must register or log in
  before entering a ranked event run.
- Santa Adventure starts Survival gameplay using the Santa Sled ship.
- The event score and leaderboard must remain separate from normal Survival
  scores and rankings.

## Santa Sled rules

- Unlimited projectiles.
- Three starting lives.
- Death consumes one life; the player resumes from the level on which they died.
- Extra lives may be collected during gameplay.
- Remaining lives reset to three at each daily reset. The design text mentions
  both 23:59 and midnight; implementation interprets this as **00:00
  Europe/Zagreb**, because it explicitly says midnight. This must be confirmed
  before the reset is released.
- On 15 December, all skills start at level 1.
- Skills progress gradually toward their maximum. All skills are at maximum for
  the full Christmas peak: 25 December 00:00 to 23:59.
- From 26 December 00:00 skills decline gradually. The New Year peak overrides
  that decline: all skills are at maximum on 1 January 00:00 to 11:59. Decline
  resumes after 12:00.
- All Santa Sled skill progression earned during the event is credited to the
  player's regular progression and persists after the event.

The precise interpolation curve for skill levels is not specified. Do not invent
a curve or map continuous progress to individual component levels until the
existing skill/progression model has been reconciled and the curve has been
approved.

## Santa Adventure collectables

- **Present:** starts at rarity 8; linearly decreases to rarity 2 by 23 December
  23:59; stays at rarity 2 through 2 January 23:59; then increases gradually to
  rarity 10 by the event end.
- **Last Chance:** from 15 January 21:00 (three hours before event end), Present
  rarity becomes 1 and remains 1 until the event ends. Present spawning is
  disabled at the event end.
- **Clean Identity Token:** rarity 7, maximum stored balance 1; available from
  31 December 23:59. It is a permanent account token. From that timestamp,
  nickname changes in the profile require and consume one token instead of using
  the normal cooldown.
- All upgrade collectables are disabled during Santa Adventure.
- Repair collectables and consumables remain enabled.
- Permanent collectables such as Save and Load Tokens are retained after the
  event.
- Santa seasonal collectables are event-scoped; the event's Gift/Present score
  is not merged into regular score or highscore.

## Event milestones and achievements

- **Xmas Miracle 2026/27:** at least 20 minutes of verified active play during
  the Christmas peak.
- **Fresh Starter 2026/27:** at least 30 minutes of verified active play during
  the New Year peak.
- **Grinch 2026/27:** account registered before event start and no event
  participation by event end.
- **Santa's Right Hand 2026/27:** first place on the final event leaderboard.
- **Elf of the Season 2026/27:** second place on the final event leaderboard.
- **Santa's Little Helper 2026/27:** third place on the final event leaderboard.

Final placement achievements must be awarded from the authoritative server-side
final standings after the event closes, not from client-submitted claims. Define
tie-breaking and account eligibility before finalization.

## Implementation and persistence boundaries

- Use the existing Santa ship assets in Modern and Futuristic. Santa Sled is a
  ship design within the Santa Adventure run.
- Use an explicit event run type and dedicated event board; do not overload
  normal Survival board IDs.
- The server must validate event window, authenticated account, run mode, event
  score, and one-time submission.
- Persist event participation and peak active-play time server-side to prevent
  client clock manipulation.
- Keep normal player progression and permanent tokens in account persistence.
  Keep event score and event achievements in event-specific storage.
- The nickname token must be consumed atomically with the nickname update; a
  failed nickname update must not consume it.
- Do not award the Grinch achievement to accounts created during or after the
  event.
- Event end disables event entry and Present spawning; final standings and
  placement achievements must remain queryable.

## Decisions required before release

1. Confirm daily life reset at 00:00 Europe/Zagreb (the source text also says
   23:59).
2. Approve the exact skill interpolation curve and the New Year peak override
   behavior.
3. Define tie-breaking for final event standings.
4. Define whether a player can resume a Santa run after browser refresh/session
   interruption, and whether event runs can be continued across daily life
   resets.
5. Define how Gift score is calculated relative to Present pickups (one point
   per Present is the safest default, but is not assumed here).
6. Confirm the Clean Identity Token is account-bound, non-transferable, and
   consumed only when a nickname actually changes.
