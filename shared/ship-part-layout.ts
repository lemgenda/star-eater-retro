/**
 * Where the parts of a ship are drawn, and which lies over which. It moves the
 * art only: shots and beams start at the mounts (`ship-mount-geometry.ts`),
 * whatever a layout says. Set in the ship sandbox and kept in
 * `data/ship-appearance.json`.
 */
import { CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS } from './ship-designs.ts';
import type { ShipMount } from './ship-mount-geometry.ts';
import { FUTURISTIC_SHEET_LAYER_ORDER, type ShipLayer, type ShipLayerId } from './ship-presentation.ts';

/** Every part with a place in the order, back to front as the game draws them without a layout. */
export const SHIP_PARTS = ['engine', 'beamWeapon', 'hull', 'projectileWeapon', 'ionCore'] as const;
export type ShipPart = (typeof SHIP_PARTS)[number];
/** The parts that can move; the hull is what they move on. */
export const MOVABLE_SHIP_PARTS = ['engine', 'beamWeapon', 'projectileWeapon', 'ionCore'] as const;
type MovableShipPart = (typeof MOVABLE_SHIP_PARTS)[number];
/** How far a part can move, in ship sizes. */
export const PART_REACH = 0.3;

/** Each Futuristic ship has a layout; the four ships of Modern share one, and so do those of Retro. */
export const PART_LAYOUT_KEYS = ['retro', 'modern', ...CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS] as const;
export type PartLayoutKey = (typeof PART_LAYOUT_KEYS)[number];

export interface PartLayout {
  /** Back to front. */
  readonly order: readonly ShipPart[];
  /** Ship space in ship sizes: x to the nose, y to starboard. */
  readonly offsets: Readonly<Record<MovableShipPart, ShipMount>>;
}

const HOME: ShipMount = { x: 0, y: 0 };
export const DEFAULT_PART_LAYOUT: PartLayout = {
  order: SHIP_PARTS,
  offsets: { engine: HOME, beamWeapon: HOME, projectileWeapon: HOME, ionCore: HOME },
};

export const isDefaultLayout = ({ order, offsets }: PartLayout): boolean =>
  order.every((part, i) => part === SHIP_PARTS[i]) && MOVABLE_SHIP_PARTS.every((part) => offsets[part].x === 0 && offsets[part].y === 0);

/** How far a layer is moved; the flames go with the engine. */
export function partOffset(layout: PartLayout, id: ShipLayerId): ShipMount {
  const part = id === 'engineGlow' ? 'engine' : id;
  return part === 'hull' || part === 'decal' || part === 'shield' ? HOME : layout.offsets[part];
}

/** The layers in the order of the layout: the flames right under the engine, decal and shield last. */
export function arrangedLayers(layers: readonly ShipLayer[], { order }: PartLayout): ShipLayer[] {
  const place = (id: ShipLayerId): number => {
    if (id === 'engineGlow') return order.indexOf('engine') - 0.5;
    return id === 'decal' || id === 'shield' ? order.length : order.indexOf(id);
  };
  return layers.toSorted((a, b) => place(a.id) - place(b.id));
}

/** The rows of a Futuristic sheet in the order of the layout, on top of the shield. */
export function arrangedSheetRows({ order }: PartLayout): (typeof FUTURISTIC_SHEET_LAYER_ORDER)[number][] {
  const place = (id: ShipLayerId): number => (order as readonly ShipLayerId[]).indexOf(id);
  return FUTURISTIC_SHEET_LAYER_ORDER.toSorted((a, b) => place(a.id) - place(b.id));
}
