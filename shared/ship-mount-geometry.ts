/**
 * Simulation-independent ship mount geometry shared by the game renderer
 * and the ship workbench. Coordinates use ship space: +x points to the nose,
 * +y points to starboard, and the origin is the ship centre.
 */
import type { MountModuleId, ShipLayer } from './ship-presentation.ts';

export interface ShipMount {
  readonly x: number;
  readonly y: number;
}

export interface ShipMountTable {
  readonly modules: Readonly<Record<MountModuleId, readonly ShipMount[]>>;
  readonly engine: ShipMount;
}

export interface PositionedShipModule {
  readonly id: MountModuleId;
  readonly variation: number;
  readonly x: number;
  readonly y: number;
}

/** Resolve every unlocked module to its configured ship-space anchor. */
export function positionedShipModules(
  layer: ShipLayer,
  mounts: ShipMountTable,
  size: number,
): PositionedShipModule[] {
  return layer.modules.flatMap((module) => {
    const points = mounts.modules[module.id as MountModuleId] ?? [];
    return points.map((point) => ({
      id: module.id as MountModuleId,
      variation: module.variation,
      x: point.x * size,
      y: point.y * size,
    }));
  });
}

/** Transform a normalized ship-space mount into arena coordinates. */
export function shipMountToArena(
  position: { readonly x: number; readonly y: number },
  facing: number,
  size: number,
  mount: ShipMount,
): { x: number; y: number } {
  const cos = Math.cos(facing);
  const sin = Math.sin(facing);
  return {
    x: position.x + (cos * mount.x - sin * mount.y) * size,
    y: position.y + (sin * mount.x + cos * mount.y) * size,
  };
}

/** The local canvas offset for a mount when the ship transform is active. */
export function shipMountToCanvas(mount: ShipMount, size: number): { x: number; y: number } {
  return { x: mount.x * size, y: mount.y * size };
}
