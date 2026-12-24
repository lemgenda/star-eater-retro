# Art References

Reference sheets the owner supplied on 2026-12-13, in answer to open
point O-03 (`docs/game-design-spec.md`, Section 20.9). They guide the
art direction. They are **not game assets**: they are not under
`assets/`, not in `asset-manifest.json`, and never loaded or shipped.

| File                          | Size       | Bytes   |
| ----------------------------- | ---------- | ------- |
| `ship-layer-variations.webp`  | 1344 x 756 | 604,370 |
| `futuristic-style-sheet.webp` | 1344 x 756 | 621,784 |

Source: supplied by the owner as JPEG and converted to WebP without loss on
2026-12-24. Their origin and licence are not
recorded. Before any part of them becomes a game asset, the owner
records a source and a licence (decision D-16, `asset-licensing.md`).

## Ship Layer Variations

Six rows of ten variations each, growing from left to right, on a black
background. Top to bottom, as they map to the layers of the spec,
Section 20.6:

1. **Projectile weapon:** a pair of small guns that grow into
   multi-barrel guns, with ammunition belts, missile racks and, last,
   rocket pods.
2. **Beam weapon:** a single thin cyan emitter that grows into a heavy
   emitter, turns violet in the later variations, and doubles in the
   last one.
3. **Shield:** a thin arc that grows into a full hexagonal bubble and
   then a ringed disc, cyan, with violet in the last one.
4. **Hull:** a grey fighter seen from above that grows wider and adds
   wing guns; the last three add gold trim.
5. **Engine:** two nozzles with blue exhaust that grow to four, on a
   widening engine block.
6. **Ion Pulse:** a small pod that gains orbiting satellites and a
   glowing cyan core.

Notes for the stages that use it:

- The sheet matches the ten-variation layer model (spec, Section 20.6).
  The layer sheet of Stage 7 fixes the mount positions; this sheet does
  not.
- Row 6 draws the Ion Pulse as a permanent part with orbiting
  satellites. The pack makes the Ion Pulse an effect, not a permanent
  layer. Stage 7 decides whether it becomes a visible layer and brings
  that decision to the owner.
- The hull's gold trim is fixed colour. The hull colour setting still
  tints the hull (spec, Section 20.6); trim may stay as an accent.

## Futuristic Style Sheet

A labelled sheet with six bands: player starfighters (six), alien enemy
ships (four, insect-like, green and purple), boss warships (five, named
on the sheet), projectiles and laser beams, skill animations (six), and
a six-frame explosion sequence.

Notes for the stages that use it:

- It sets the Futuristic look: painted metal, emissive panels, cyan,
  green and violet energy, and soft glows (Stage 11).
- The enemy colours on the sheet do not follow the game's enemy colour
  families (teal, silver, blue, pink; spec, Section 9). Those families
  are gameplay information, so Futuristic enemies keep them.
- The boss names on the sheet are not the game's bosses and are not
  adopted. Each boss keeps its id and name in `data/bosses.json`.
- `Futuristic3D.jpg`, named in the original pack, is a different file
  and is still not in the repository. Stage 11 took its art direction
  from this sheet instead (`../futuristic-art-direction.md`).
