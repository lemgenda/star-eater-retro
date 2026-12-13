# Asset Usage Map

How each group of assets reaches the screen or the speakers, checked in
the code on 2026-12-13. Every file under `assets/` is named somewhere in
the repository. The manifest lists the files that name each one
(`usageReferences`).

## Sprites: `assets/images/design/*.svg` (53 files)

- **Loader:** the asset registry (`js/modules/render/asset-registry.ts`)
  keys sprite URLs by presentation style and asset id. This folder is
  the base set and the Modern style's art; a style's own folder
  (`assets/images/styles/<style>/`, none yet) is imported lazily and
  overrides the base one asset at a time. `SpriteCache`
  (`render/sprite-cache.ts`) loads the active style's URLs;
  `applyVisualStyle` (`js/modules/app/visual-style.ts`) runs it at boot
  and sets `body[data-style]`. All 53 are downloaded in every mode,
  whether or not the run needs them.
- **Names:** the file name without `.svg` is the sprite name. It is
  given in data:
  - `sprite` fields in `data/game.json` (collectables);
  - `data/enemies.json` (16 enemies);
  - `data/bosses.json` (5 bosses);
  - `data/achievements.json` (10 badges).

  Three are named in code: the projectile sprites in `shot-presenter.ts`, and
  `player-avatar` and `player-decal` in `player-painter.ts`.
- **Drawing:** each sprite is a single-colour SVG. `SpriteCache.get`
  tints it to the colour the painter asks for and caches the raster
  per (sprite, colour, size). So one file serves every colour; enemy
  colours come from `data/enemies.json`.
- **Also used by:**
  - `player-avatar.svg` in CSS: `css/components/endings.css` (ending
    art) and the profile preview mask (`ship-colour-picker.ts`);
  - `player-decal.svg` in the same profile preview.
- **Achievement badges** are pixel art with their own colours. The
  statistics panel (`js/modules/ui/stats-panel.ts`) shows them as
  `<img>` through its own glob; `SpriteCache` also loads them.

## HUD and Controls: `assets/images/branding/hud-*.svg` (16 files)

- **Loader:** `<img>` elements in `index.html`. The sound toggle swaps
  `hud-controls-sound-on.svg` and `hud-controls-sound-off.svg` in
  `js/modules/app/settings-presenter.ts`. Vite fingerprints the URLs.
- They are decorative next to text labels (empty `alt`), so the labels
  carry the meaning.

## Branding (4 files)

- `logo.svg`: `index.html`, the manuals, legal and spec pages, the
  account dialogs, and the email templates through `accounts-api.ts`.
- `favicon.ico`: `index.html` and `vite.config.ts`.
- `apple-touch-icon.png`, `icon-512.png`: `index.html` (touch icon and
  structured data).

## Fonts (4 files)

- Press Start 2P WOFF2 (latin, latin-ext) and TTF are declared in
  `css/above-the-fold.css` and `css/docs.css`. `index.html` preloads
  the latin WOFF2.
- The readable-font setting swaps dialog text to the system face
  (`--font-readable`); no other font file exists.

## Recorded Sounds: `assets/audio/design/` (75 files)

- **Loader:** `data/sounds.json` maps 24 sound ids and the engine loop
  (`thrust`) to 25 file stems. `js/modules/audio/sfx/sample-bank.ts`
  picks the first format the browser plays from the ladder: Opus, then
  AAC, then MP3. It decodes only those files.
- **Playing:** `audio-director.ts` turns game events into sound ids. A
  sound id with no recording, or a file that fails to decode, falls
  back to its synth patch in `js/modules/audio/sfx/patches.ts`.

## Code-Drawn and Synthesised Presentation

These have no file, but every style must cover them:

| Presentation               | Module                               |
| -------------------------- | ------------------------------------ |
| Arena background, hatching | `render/arena-presenter.ts`          |
| Beams, hazards, radar      | `render/arena-presenter.ts`          |
| Player shots, Nose Beam    | `render/shot-presenter.ts`           |
| Shield, aura, afterimages  | `render/player-painter.ts`           |
| Exhaust flame              | `render/exhaust.ts`                  |
| Bursts, shake, pickup fly  | `render/effects.ts`                  |
| Rare markers, Endless ring | `render/arena-cues.ts`               |
| Collectable blink, glow    | `render/collectable-painter.ts`      |
| Synth sound effects        | `audio/sfx/patches.ts`               |
| Music (9 tracks)           | `data/music.json`, `audio/music/`    |
| HUD, menus, dialogs        | `index.html`, `css/components/*.css` |

## By Game Mode

- **Campaign and Endless:** player ship, enemies, bosses, projectiles,
  gold, green, blue and purple stars, Red Rocket, Azure Bomb,
  StarBlaster pickup, bullet and Ammo Storage (from level 61), HUD,
  badges, branding, fonts, every sound.
- **Endless only:** Welding Set, Hull Plate, Shield Upgrade, Bullet
  Pack, Battery Pack, Battery Bank, Save and Load Tokens, and the Nose
  Beam and Endless HUD icons.
