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
 * Anchors measured on today's sprite (`player-avatar.svg`): nose tip at
 * x 572 of 640, wing tips at x 80 to 130 and y 96 to 144, the inner wing
 * from x 285 to 378, the nozzle at x 32.
 */
const BASE_MOUNTS: MountTable = {
  modules: {
    noseBlasters: mirrored(0.27, 0.09),
    innerWingBlasters: mirrored(0.02, 0.22),
    thirdNoseBlaster: [{ x: 0.33, y: 0 }],
    noseEmitter: [{ x: 0.4, y: 0 }],
    wingTipLasers: mirrored(-0.33, 0.33),
  },
  engine: { x: -0.45, y: 0 },
};

/** One table per style; the three share today's anchors until each style's ship art exists (Stages 9 to 11). */
export const MOUNT_TABLES = {
  retro: BASE_MOUNTS,
  modern: BASE_MOUNTS,
  futuristic: BASE_MOUNTS,
} as const satisfies Record<VisualStyleId, MountTable>;

/** The ship transform: a ship-space point in arena coordinates. */
export function shipToArena(pos: Vec2, facing: number, size: number, mount: Mount): Vec2 {
  return add(add(pos, scale(fromAngle(facing), mount.x * size)), scale(fromAngle(facing + Math.PI / 2), mount.y * size));
}
