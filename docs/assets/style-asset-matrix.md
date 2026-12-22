<!-- markdownlint-disable MD013 -->

# Style Asset Matrix

Current source and runtime baseline: 2026-12-20. Asset presence is not proof of integration or visual parity; production and sandbox must both be checked.

## Current implementation state

- **Retro:** 49 style-owned generic sprite files are registered. Shared canvas painters cover modular ship components, shots, beams, effects and the visual HUD. `RetroHudLayer` paints HUD values, meters, power states and boss-bar presentation on a pixel-aligned canvas; the semantic DOM remains present as the accessible value/control mirror. The canvas-first HUD gate is implemented, with responsive and assistive-technology visual review retained in the final browser parity gate.
- **Modern:** the generic sprite registry is deliberately `modern: {}`. Ship/game objects remain canvas-first. A separate loader applies 16 Modern HUD SVGs, and the Santa SVG is used by production and sandbox. The Modern directory has 74 files (16 WebP, 52 SVG, three CSS and three SCSS); 57 are under review, including unreferenced background tiles and object artwork.
- **Futuristic:** 44 generic logical sprites are registered (21 nested enemy/boss hulls and 23 standard collectables). Six player/Xmas chassis sheets load through the dedicated shared loader. The background compositor uses 25 tiled layers and two spawnable-object atlases. The Futuristic folder contains 161 files; 77 have verified runtime mappings and 84 remain under review.

## Owner-approved visual contracts

### Retro 8-bit

- Ship sprites, game objects and effects use canvas-drawn pixel art on a shared low-resolution grid.
- HUD visuals should be drawn directly on canvas as much as practical.
- HTML/CSS remains appropriate for accessibility, input handling and layout.
- Dialogs and typography retain a pixelated arcade aesthetic.

### Modern 2D

- Ship components and gameplay objects remain canvas-first; do not introduce a prepared raster sprite pack.
- Use Iconify SVG or pure CSS for dedicated icons and UI artwork; Modern HUD icons use the dedicated SVG loader.
- Effects use HTML/CSS or code-generated presentation.
- HUD uses HTML/CSS with clean Iconify SVG icons.
- Use sharp geometry and solid colours; avoid gradients.

### Futuristic 3D

- Ship components and game objects use prepared WebP image-sheet sprites.
- Major and complex effects use prepared WebP image-sheet sprites; small transient effects may use CSS or code-generated rendering.
- Prepared image elements are required throughout the HUD, including buttons, meters, counters, panels and modal controls.
- Dialogs use prepared image backgrounds and futuristic typography.

## Runtime coverage

| Area | Verified current state | Open work |
| --- | --- | --- |
| Generic sprite registry | Retro 49; Modern 0; Futuristic 44 logical IDs | Complete Modern directory consumer audit |
| Modern HUD | 16 dedicated HUD SVGs active; Santa SVG referenced | Review remaining 57 Modern assets and verify all style states |
| Futuristic player | Six 10x6 chassis sheets shared by production and sandbox | Browser screenshot parity across all presets and upgrade ranks |
| Futuristic enemies/bosses | 16 enemy variants and five boss hulls mapped | Verify facing and scale in live gameplay |
| Futuristic collectables | 23 standard collectables mapped | Keep two seasonal-only items excluded pending event rules |
| Futuristic backgrounds | 25 tiles and two spawnable-object atlases wired | Verify randomized level coverage and responsive rendering |
| Futuristic VFX/HUD/extras | 84 files remain under review | Consumer mapping, frame metadata, remaining HUD slicing, visual review and licensing |
| HUD | Futuristic frame, topbar, dialog frame and live shield/hull/energy fill artwork wired behind semantic DOM | Cooldown rings, segmented cell fills, power/toggle artwork, general modal controls and final source-rectangle verification |

## Cross-runtime invariants

- The shared ship-presentation contract owns layer order, visibility, tint, variation, animation and mount selection.
- Futuristic beam and projectile weapon layers render above the hull; shield and engine layers remain behind it. Keep this order synchronized in the game and sandbox.
- Futuristic style-owned sprites preserve authored palettes. Base fallback sprites retain the shared tint path.
- Ship sheet row order is hull, shield, engine, projectile weapon, beam weapon and ion core; the shared layer-order map determines draw order, not row order.
- Gameplay, hitboxes, damage, firing, movement and progression remain independent of visual style.
- Runtime parity requires browser checks and screenshot evidence; source-contract tests alone are insufficient.
