/**
 * Futuristic ship presets are the top-down layered sheets in sandbox/assets.
 * Each preset is one 10-column x 6-row sheet; profile values select the preset,
 * while each ship part keeps its own independent progression variation.
 */
export const CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS = ['comet', 'hunter', 'shadow', 'striker', 'thunder'] as const;
export type CanonicalFuturisticShipDesign = (typeof CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS)[number];

/** All IDs accepted by the appearance config and older clients. */
export const FUTURISTIC_SHIP_DESIGN_IDS = [...CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS, 'white', 'black', 'blue', 'cherry'] as const;
export type FuturisticShipDesign = (typeof FUTURISTIC_SHIP_DESIGN_IDS)[number];

/** Legacy preset IDs retained for backwards-compatible sheet/config loading. */
export const FUTURISTIC_SHIP_DESIGN_ALIASES = {
  white: 'hunter',
  black: 'shadow',
  blue: 'comet',
  cherry: 'striker',
} as const satisfies Record<string, CanonicalFuturisticShipDesign>;

/** Resolve a stored or client-supplied ID to the canonical production preset. */
export function canonicalFuturisticShipDesign(design: FuturisticShipDesign | null): CanonicalFuturisticShipDesign | null {
  if (design === null) return null;
  if ((CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS as readonly string[]).includes(design)) {
    return design as CanonicalFuturisticShipDesign;
  }
  return FUTURISTIC_SHIP_DESIGN_ALIASES[design as keyof typeof FUTURISTIC_SHIP_DESIGN_ALIASES];
}

export const DEFAULT_FUTURISTIC_SHIP_DESIGN: CanonicalFuturisticShipDesign = 'hunter';
