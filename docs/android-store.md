# Store Page of the Android App

Draft for step D6 of `docs/implementation-plan.md`, section 7. Nothing here is
sent to the store before the owner has read it. The rules were read on
2026-12-29 and are checked again in the console of the store.

## Limits

| Part              | Limit                                              |
| ----------------- | -------------------------------------------------- |
| Name              | 30 characters                                      |
| Short description | 80 characters                                      |
| Full description  | 4,000 characters                                   |
| Pictures          | 2 to 8 of a phone, JPEG or PNG, sides 320 to 3,840 |
| Banner and icon   | Required; the console names the sizes              |

No word about price, rank or awards in the name and the texts. The store does
not take WebP, so its pictures are made for it and stay out of the site.

## English

**Name:** Star Eater Retro

**Short description:** Dodge, collect stars and beat giant bosses in a retro
space arcade game.

**Full description:**

Collect Gold Stars, dodge everything else. Star Eater Retro is a space arcade
game in the old style: easy to pick up, hard to put down, one more try every
time.

THE CAMPAIGN
75 levels against rammers, shooters and destroyers. Five giant bosses guard the
way, and smaller ones wait in between. Every big boss you beat gives your ship a
new power: Radar, Shield, Ion Pulse and more.

SURVIVAL
Pick up shots, beams and ship parts, choose a perk after big fights and see how
far you get. The levels follow you: fly well and stronger enemies come; have a
bad level and they ease off. Your upgrades stay with you for the next run.

THREE LOOKS
Play the same game in pixels (Retro), in clean shapes (Modern) or with painted
ships and films (Futuristic, once you have cleared the campaign with an
account).

YOUR SHIP, YOUR PILOT
Choose a ship in the hangar, pick its colours or weapon effects, watch it grow
and draw a pilot of your own.

MADE FOR YOUR HANDS
Touch controls with one stick, keyboard or gamepad. Settings for less motion, a
more readable font and left-handed play, and an assist mode that slows the game
and gives extra lives.

GOOD TO KNOW

- The game needs an internet connection.
- Without an account you play the campaign in the Retro look. An account opens
  Survival, the Modern look, saves on all your devices and the shared boards.
- Accounts are for players from 16 years.
- No advertising, no tracking, nothing to buy.
- In English and Croatian.

## Croatian

**Name:** Star Eater Retro

**Short description:** Izbjegavaj, skupljaj zvijezde i pobijedi divovske bossove
u svemirskoj arkadi.

**Full description:**

Skupljaj zlatne zvijezde i izbjegavaj sve ostalo. Star Eater Retro svemirska je
arkada u starom stilu: brzo je naučiš, teško je ostaviš i uvijek poželiš još
jedan pokušaj.

KAMPANJA
75 razina protiv nabijača, strijelaca i razarača. Put čuva pet divovskih
bossova, a između njih čekaju manji. Svaki veliki boss kojeg pobijediš donosi
tvom brodu novu moć: radar, štit, ionski puls i druge.

PREŽIVLJAVANJE
Skupljaj oružje, zrake i dijelove broda, biraj pogodnost nakon velikih borbi i
provjeri dokle možeš. Razine prate tebe: letiš li dobro, dolaze jači
neprijatelji, a nakon loše razine popuste. Nadogradnje ti ostaju za sljedeću
igru.

TRI IZGLEDA
Igraj istu igru u pikselima (Retro), u čistim oblicima (Moderni) ili s oslikanim
brodovima i filmovima (Futuristički, kad uz račun prijeđeš kampanju).

TVOJ BROD, TVOJ PILOT
Odaberi brod u hangaru, njegove boje ili efekte oružja, gledaj ga kako raste i
nacrtaj vlastitog pilota.

PO TVOJOJ MJERI
Upravljanje dodirom s jednom palicom, tipkovnicom ili kontrolerom. Postavke za
manje kretanja, čitljiviji font i ljevake te pomoć koja usporava igru i daje
dodatne živote.

DOBRO JE ZNATI

- Igra treba internetsku vezu.
- Bez računa igraš kampanju u izgledu Retro. Račun otvara preživljavanje, izgled
  Moderni, spremanje na svim uređajima i zajedničke ljestvice.
- Račun mogu otvoriti igrači od 16 godina.
- Bez oglasa, bez praćenja i bez kupnje.
- Na hrvatskom i engleskom.

## Pictures

Six of a phone held sideways, 2,340 x 1,080, taken from the game: the start
screen, a campaign level in Retro, a boss in Futuristic, a Survival level in
Modern, the hangar, the high scores. No nickname of a real player in view.

## Data Safety Form

Answers that agree with `legal.html`. "Shared" is no for all: Cloudflare works
for us, which the form is to be checked for.

| Data                        | Type in the form          | Needed | Why      |
| --------------------------- | ------------------------- | ------ | -------- |
| Email address               | Email address             | Yes    | Account  |
| Nickname, account number    | User IDs                  | Yes    | Account  |
| Country, age group, gender  | Other personal info       | No     | Profile  |
| Kills, levels, time, scores | App interactions          | Yes    | Game     |
| Tester reports and surveys  | Other user content        | No     | Testing  |
| Hash of the network address | Device or other IDs       | Yes    | Security |

- Everything travels encrypted (HTTPS).
- "Needed: yes" is for players with an account; the campaign works without one.
- Portraits get words from fixed lists, never a photo.
- Recordings of testers go to Google Drive outside the app. They are not part of
  the app's own data.
- **The web page for deleting an account**, which the store asks for, is
  `legal.html#delete-account` on the site.

## Age Rating and Audience

- Violence: spaceships and bosses explode; no blood, no people harmed.
- No gambling, no purchases, no bad language, no location.
- Players see each other's nicknames, scores and, if public, profiles. They
  cannot write to each other.
- Audience: 16 to 17, and 18 and over, because an account needs 16 years.

## Decisions of the Owner

- The id of the app cannot change later. Proposal: `hr.lemgenda.stareater`.
- The email address for questions of players is shown on the store page.
