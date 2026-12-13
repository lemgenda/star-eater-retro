# Asset Gaps

What is missing, duplicated or a stand-in, measured against the code on
2026-12-13 and the plan in `docs/modular-ship-prompt-pack.md`. Nothing
here has been changed; each line names the stage that resolves it.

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
  Red Rocket, Azure Bomb). They are UI icons used as sprites; each
  needs bespoke art per style (Stages 9 to 11).
- **No background art:** the arena is a solid fill with code hatching.

## Needed by the Plan (No File Yet)

| Need                                | Count         | Stage |
| ----------------------------------- | ------------- | ----- |
| Retro pixel art for every sprite    | about 45      | 9     |
| Modern refinements of today's art   | about 30      | 10    |
| Futuristic pre-rendered sprites     | about 45      | 11    |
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
Since v0.42.0 they use placeholder sprites from today's art, set by
`sprite` in `data/game.json` and told apart by their glow colour:
Structural Elements and Armour Plate use the hull plate, the Shield
Generator Part and Star Energy the shield upgrade, Engine Parts the ammo
storage and the Alien Laser the battery bank. Their own art comes with
the style stages.

## Blockers

- **Audio licence:** the 25 recordings came from the JavaScript version
  (`lemgenda/main`). Their author and licence are not recorded. See
  `asset-licensing.md`.
- **Futuristic reference:** `Futuristic3D.jpg` has not been supplied.
- **Art production:** no image generation tool is reachable here. Art
  must come from the owner, a commission, or a licensed source.
