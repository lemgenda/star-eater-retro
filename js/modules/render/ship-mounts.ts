/**
 * Where each ship module sits, per presentation style (spec 20.6). Anchors
 * are in ship space: units of the ship's size, x toward the nose, y to
 * starboard, the origin at the ship's centre (the centre of the 640 x 640
 * sprite). Every layer is drawn through the one ship transform, the
 * simulation's position and facing, so a module and its shots stay
 * together. The normalized anchors are authored in the sandbox and validated
 * as part of the shared appearance configuration.
 */
import { add, fromAngle, scale, type Vec2 } from '../core/vec2.ts';
import type { VisualStyleId } from '../../../shared/visual-styles.ts';
import type { MountModuleId } from './ship-layers.ts';
import { shipAppearanceConfig } from '../../../shared/ship-appearance.ts';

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

/** Mount geometry is authored in the sandbox and validated as shared game data. */
export const MOUNT_TABLES = shipAppearanceConfig.mounts satisfies Record<VisualStyleId, MountTable>;

/** The ship transform: a ship-space point in arena coordinates. */
export function shipToArena(pos: Vec2, facing: number, size: number, mount: Mount): Vec2 {
  return add(add(pos, scale(fromAngle(facing), mount.x * size)), scale(fromAngle(facing + Math.PI / 2), mount.y * size));
}
