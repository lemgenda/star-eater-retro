# Modular Ship Layer Sheet

Status: **approved by the owner** (v0.46.0). The mount positions and
the answers in Section 3 hold for the style stages (9 to 11).

Code: the layer model `js/modules/render/ship-layers.ts`, the mount
tables `js/modules/render/ship-mounts.ts`, the placeholder art
`js/modules/render/layer-painter.ts` and the painter
`js/modules/render/player-painter.ts`. Tests:
`tests/unit/ship-layers.test.ts`.

## 1. Layers

Drawn back to front in the order of the table, all in one transform:
the ship's position and facing from the simulation. The model is
derived from the world every frame (component levels, mastery ranks,
unlocks); nothing is stored.

| Layer              | Variation from       | Colour | Shown when            |
| ------------------ | -------------------- | ------ | --------------------- |
| `engineGlow`       | Rear Jets rank       | hull   | thrusting             |
| `engine`           | Rear Jets rank       | hull   | always                |
| `beamWeapon`       | beam damage rank     | decal  | Alien Laser collected |
| `hull`             | Structural Integrity | hull   | always                |
| `projectileWeapon` | blaster damage rank  | decal  | StarBlaster held      |
| `decal`            | Structural Integrity | decal  | a decal colour is set |
| `shield`           | Capacitor rank       | hull   | the shield is up      |

Variations run 0 to 9 in code (variation 1 to 10 on art sheets):
`variation = min(9, floor(10 * share))`, where the share is a rank out
of 10 or a component level out of its levels. Rank 0 is variation 0
(P-14). The campaign shows variation 0 of every layer and no milestone
mount (D-13). Every layer hides when the ship is destroyed.

Animation states: `idle`, `thrust` (engine and glow while thrusting),
`firing` and `cooldown` (beam weapon), `active` (shield).

Colour rules: hull, shield and engine take the hull colour; weapons and
weapon effects take the decal colour on a fixed shape with a light core
(D-15). With no decal colour the weapons take a neutral `#9fe8ff`. A
custom hull too dark for the arena keeps its light outline (v0.38.0).

## 2. Mounts

Ship space has the nose along +x, measured in ship sizes: (0.5, 0) is
the nose tip, (-0.5, 0) the tail, positive y the ship's right. Every
style uses this table until its art needs its own. "Blaster" is the
`projectileWeapon` layer and "beam" the `beamWeapon` layer.

| Mount            | x     | y    | Layer   | Shown at                  |
| ---------------- | ----- | ---- | ------- | ------------------------- |
| `noseBlaster`    | 0.46  | 0    | blaster | blaster ranks 0-2 and 10  |
| `innerWingLeft`  | 0.08  | -0.2 | blaster | blaster ranks 3 to 10     |
| `innerWingRight` | 0.08  | 0.2  | blaster | blaster ranks 3 to 10     |
| `beamEmitter`    | 0.5   | 0    | beam    | the Alien Laser           |
| `wingTipLeft`    | -0.34 | -0.4 | beam    | Dual Laser (rank 8)       |
| `wingTipRight`   | -0.34 | 0.4  | beam    | Dual Laser (rank 8)       |
| `engineNozzle`   | -0.56 | 0    | engine  | always                    |

The placeholder layers at ranks 0, 3, 6 and 10 (Endless, default
gold hull, red decal): the nacelles grow with the Rear Jets, the
inner-wing blasters replace the nose blaster at rank 3, the wing-tip
lasers come with the Dual Laser (rank 8) and the nose blaster returns
beside the wing blasters at rank 10.

![Placeholder ship layers at ranks 0, 3, 6 and 10](modular-ship-sheet.png)

## 3. Owner Decisions (v0.46.0)

1. **Blaster guns.** Blaster damage ranks 0 to 2: the nose gun only.
   Ranks 3 to 9: the two inner-wing guns, no nose gun. Rank 10: the two
   inner-wing guns and the nose gun. The wing-tip mounts hold the Dual
   Laser beams.
2. **Extra guns fire.** Every gun fires its own bullet: more damage per
   trigger pull and more bullets used. Each Dual Laser beam draws its
   own energy. Mastery counts one use per trigger pull.
3. **Rear sweep.** At beam damage rank 10, when a sweep ends, the wing
   beams turn outward from straight ahead to 100 degrees over 0.6 s,
   burning at a falling share and drawing no energy, while the cooldown
   runs (`noseBeam.rearSweep` in `data/arsenal.json`).
