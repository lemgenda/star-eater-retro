<!-- markdownlint-disable MD013 MD060 -->

# Style Asset Matrix

This matrix reflects the 2026-12-20 repository state and the rendering
contracts recorded in `docs/SHIP-ARCHITECTURE-HANDOVER.md`. File presence
is not the same as runtime integration or visual approval.

## Current asset coverage

| Asset group | Retro | Modern | Futuristic |
| --- | --- | --- | --- |
| Player hull | Pixel-art/base presentation | SVG/CSS contract; player SVG exists | Prepared ship sheets under `futuristic/ships/player/` |
| Ship modules | Retro canvas/pixel presentation | SVG or pure CSS only; current Canvas2D path is still open | Prepared sheet layers and module presentation; visual verification open |
| Enemies | Retro sprite set | 4 archetype SVGs with embedded path data and CSS fill styling; inline integration open | 16 prepared enemy variants mapped to gameplay logical IDs |
| Bosses | Retro sprite set | 5 SVG/CSS boss shapes; inline integration open | 5 prepared boss sprites mapped to gameplay logical IDs |
| Projectiles and beams | Retro presentation | No style-local projectile SVGs yet; implement as inline SVG/pure CSS, not raster. Canvas2D paths remain open | Prepared projectile/beam VFX exist; runtime mapping and visual review open |
| Collectables | Retro art | 25 SVGs (23 gameplay kinds plus two extras); renderer integration open | 23 gameplay sprites mapped; two extra files unused |
| HUD icons | Branding icons / Retro treatment | 16 Modern HUD SVGs with style switching | 9 prepared HUD atlases; slicing and full HUD integration open |
| Modal icons | 32 shared achievement badge SVGs in the stats/profile dialog | Same 32 shared badge SVGs; other controls are text-labelled | Prepared dialog atlas exists; slicing and control mapping open |
| Background | CSS starfield | CSS starfield; Modern art coverage remains open | Six base tiles plus Stars/Gasses/Galaxy parallax layers, generated per level |
| VFX | Code/pixel presentation | SVG/CSS only; Canvas2D effects remain open | 52 prepared VFX sheets; frame/alpha/orientation review and integration open |
| Typography | Retro pixel theme | Exo 2 theme | Exo 2 theme |
| Sound | Synthesised chip patches | Synthesised audio | Synthesised audio |

## Futuristic background composition

Each level uses all six base scene tiles in a shuffled 3x2 grid. Every tile
receives one of four Stars variants. Gasses and Galaxy objects independently
appear on a random subset of one to six tiles, each with a randomly selected
variant. The layer order is Stars (deepest/slowest), Gasses (middle) and
Galaxy objects (top/fastest). Black-backed plates use screen blending.

The generator uses a separate seeded RNG derived from the run RNG state and
level number, so it does not change simulation randomness. A level change or
new run creates a new composition. Desktop/mobile browser screenshots are
still required before visual sign-off.

## Shared assets

The game and sandbox now use the same files under
`assets/images/styles/`. The sandbox's duplicate `sandbox/assets/` tree
has been removed on the integration branch. Player ship sheets are resolved
from the same `data/ship-appearance.json` paths in production and sandbox.

## Modern asset structure

- `modern/collectables/`: SVGs plus the mask stylesheet.
- `modern/player-enemies/`: player/Santa and enemy/boss SVGs with embedded
  standard path data; insert inline so sibling CSS fill styles can apply.
- `modern/hud/`: 16 style-local HUD icons.
- Each folder has an SCSS authoring source and a checked-in CSS output where
  required. Sass compilation is not part of the current build.

## Remaining work

- Finish the Modern SVG/CSS renderer path; the current production renderer
  still draws ship modules, projectiles, beams and effects through Canvas2D.
- Integrate Modern collectable SVGs and player/enemy inline SVGs into the
  actual Modern game renderer.
- Slice and integrate all Futuristic HUD atlas elements and controls.
- Map prepared Futuristic VFX/projectile sheets into production presenters.
- Complete binary-level checks for dimensions, alpha bounds, frame geometry,
  orientation and edge continuity.
- Capture production and sandbox screenshots across all styles and required
  ranks/encounters before visual sign-off.
- Resolve the 278 unrecorded licence/provenance entries.
