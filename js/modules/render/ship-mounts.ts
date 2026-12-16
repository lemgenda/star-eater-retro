/**
 * Production-facing aliases for the shared ship mount geometry.
 * The normalized anchors are authored in the sandbox and validated as
 * shared appearance configuration.
 */
import type { VisualStyleId } from '../../../shared/visual-styles.ts';
import { shipAppearanceConfig } from '../../../shared/ship-appearance.ts';
import {
  shipMountToArena,
  type ShipMount,
  type ShipMountTable,
} from '../../../shared/ship-mount-geometry.ts';
import type { Vec2 } from '../core/vec2.ts';

export type Mount = ShipMount;
export type MountTable = ShipMountTable;

/** Mount geometry is authored in the sandbox and validated as shared game data. */
export const MOUNT_TABLES = shipAppearanceConfig.mounts satisfies Record<VisualStyleId, MountTable>;

/** The ship transform: a ship-space point in arena coordinates. */
export function shipToArena(pos: Vec2, facing: number, size: number, mount: Mount): Vec2 {
  return shipMountToArena(pos, facing, size, mount);
}
