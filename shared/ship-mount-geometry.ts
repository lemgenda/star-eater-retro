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

/** Resolve physical modules to configured anchors; stat tracks have no mount. */
export function positionedShipModules(
  layer: ShipLayer,
  mounts: ShipMountTable,
  size: number,
): PositionedShipModule[] {
  return layer.modules.flatMap((module) => {
    if (!(module.id in mounts.modules)) return [];
    const id = module.id as MountModuleId;
    return mounts.modules[id].map((point) => ({
      id,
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


/**
 * Return the centroid of the physical anchors represented by a presentation
 * layer. Progression-only stat modules are ignored because they have no mount.
 */
export function centeredShipModuleMount(
  layer: ShipLayer,
  mounts: ShipMountTable,
): ShipMount | null {
  const points = positionedShipModules(layer, mounts, 1);
  if (points.length === 0) return null;
  return {
    x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
    y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
  };
}
