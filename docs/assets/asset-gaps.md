# Asset Gaps

What is missing, duplicated or a stand-in, measured against the code on
2026-12-15 and the plan in `docs/modular-ship-prompt-pack.md`. Completed
style art is recorded as done; remaining owner-dependent work is listed
as a blocker rather than treated as an implementation task.

## Broken or Missing Today

- No file is referenced and missing. Every path named in code, data,
  CSS or HTML exists (checked by `tests/unit/asset-manifest.test.ts`).
- No sprite named in `data/*.json` lacks a file.

## Duplicates and Near-Duplicates

- `assets/images/branding/hud-top-star.svg` is byte-identical to
  `assets/images/design/collectable-gold-star.svg`. Both are
  downloaded. Resolve in Stage 2, when the asset registry can serve one
  file to both uses.
- The 16 enemy SVGs are 4 shapes in 4 colour families. The files
  differ only in fill, and `SpriteCache` tints sprites anyway, so 4
  files would do. Resolve in Stage 2. The colour families themselves
  are gameplay information and stay in data.

## Stand-Ins

- **Font Awesome game art:** 31 Font Awesome icons stand in for game
  art. They cover the player hull, the 16 enemies, the 5 bosses, the 3
  projectiles and 6 collectables (gold, green, blue and purple stars,
  Red Rocket, Azure Bomb). Retro and Futuristic have their own sprites
  since v0.41.0, and Modern since v0.49.0, so no style draws a game
  object with a generic icon any more; the icon files stay as the
  fallback art.
- **No background art:** the arena is a solid fill with code hatching.

## Needed by the Plan (No File Yet)

| Need                                | Count         | Stage |
| ----------------------------------- | ------------- | ----- |
| Retro pixel art for every sprite    | done (49)     | 9     |
| Modern refinements of today's art   | done (32)     | 10    |
| Futuristic pre-rendered sprites     | done (49)     | 11    |
| Hull variations                     | 10 per style  | 7, 9+ |
| Shield variations                   | 10 per style  | 7, 9+ |
| Engine variations                   | 10 per style  | 7, 9+ |
| Projectile weapon tiers and modules | 10 + 3 mods   | 7, 9+ |
| Beam weapon tiers and modules       | 10 + 5 mods   | 7, 9+ |
| Ion Pulse effect stages             | per track     | 7, 12 |
| New collectables                    | 6             | 4     |
| Backgrounds per style               | 1 or more     | 9+    |
| Explosion and impact frames         | per style     | 12    |
| UI fonts for Modern and Futuristic  | 2             | 10,11 |
| Sound sets per style (optional)     | up to 25 each | 12    |

The six new collectables are Structural Elements, Armour Plating, a
Shield Generator part, Engine Parts, Star Energy and the Alien Laser.
Stage 4 registers placeholders for them.

## Blockers

- **Asset provenance and licences:** the manifest flags 107 files for
  owner review: 75 audio files (25 recordings in three formats) and 32
  achievement badge icons. Their original source/licence evidence is not
  recorded. This is an unresolved clearance status, not a finding of
  infringement. See `asset-licensing.md` for the separate owner actions.
- **Futuristic reference:** `Futuristic3D.jpg` has not been supplied.
  Two owner reference sheets are in `references/` (2026-12-13); they
  guide the style but carry no recorded licence.
- **Art production:** no image generation tool is reachable here. Art
  must come from the owner, a commission, or a licensed source.
