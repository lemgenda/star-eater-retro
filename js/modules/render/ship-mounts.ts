/**
 * Where each ship module sits, per presentation style (spec 20.6). Anchors
 * are in ship space: units of the ship's size, x toward the nose, y to
 * starboard, the origin at the ship's centre (the centre of the 640 x 640
 * sprite). Every layer is drawn through the one ship transform, the
 * simulation's position and facing, so a module and its shots stay
 * together. The positions are placeholders until the owner approves the
 * layer sheet (docs/architecture/modular-ship.md).
 */
import { add, fromAngle, scale, type Vec2 } from '../core/vec2.ts';
import type { VisualStyleId } from '../../../shared/visual-styles.ts';
import type { MountModuleId } from './ship-layers.ts';

export interface Mount {
  readonly x: number;
  readonly y: number;
}

export interface MountTable {
  /** Every point of a mount module: a pair for wing and nose pairs, one for a centre part. */
  readonly modules: Readonly<Record<MountModuleId, readonly Mount[]>>;
  /** The engine nozzle, where the exhaust leaves the ship. */
  readonly engine: Mount;
}

const mirrored = (x: number, y: number): readonly Mount[] => [
  { x, y: -y },
  { x, y },
];

/**
 * Anchors on the project's hull design (`player-avatar` in
 * `tooling/sprite-art/designs.py`, 0 to 100 with the centre at 50), which
 * the Retro, Modern and Futuristic sprites all draw (Stage 11): the
 * fuselage runs from the tail at x 14 to the nose at x 95, the wings from
 * y 8 to y 92 between x 24 and x 58, and the two engine pods sit at
 * y 30 to 40 and 60 to 70 behind x 26.
 */
const HULL_MOUNTS: MountTable = {
  modules: {
    noseBlasters: mirrored(0.22, 0.07),
    innerWingBlasters: mirrored(-0.06, 0.22),
    thirdNoseBlaster: [{ x: 0.33, y: 0 }],
    noseEmitter: [{ x: 0.4, y: 0 }],
    wingTipLasers: mirrored(-0.2, 0.36),
  },
  engine: { x: -0.36, y: 0 },
};

/** One table per style; the three styles draw one hull design, so they share its anchors. */
export const MOUNT_TABLES = {
  retro: HULL_MOUNTS,
  modern: HULL_MOUNTS,
  futuristic: HULL_MOUNTS,
} as const satisfies Record<VisualStyleId, MountTable>;

/** The ship transform: a ship-space point in arena coordinates. */
export function shipToArena(pos: Vec2, facing: number, size: number, mount: Mount): Vec2 {
  return add(add(pos, scale(fromAngle(facing), mount.x * size)), scale(fromAngle(facing + Math.PI / 2), mount.y * size));
}
