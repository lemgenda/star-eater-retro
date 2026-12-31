/**
 * Futuristic ship presets are the top-down layered sheets under
 * assets/images/styles/futuristic/ships/, shared by the game and the sandbox.
 * Each preset is one 10-column x 6-row sheet; profile values select the preset,
 * while each ship part keeps its own independent progression variation.
 */
export const CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS = ['comet', 'hunter', 'shadow', 'striker', 'thunder', 'santa', 'starfighter', 'battlestar', 'scout', 'interceptor'] as const;
export type CanonicalFuturisticShipDesign = (typeof CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS)[number];

/** All IDs accepted by appearance config and older clients. */
export const FUTURISTIC_SHIP_DESIGN_IDS = [...CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS, 'white', 'black', 'blue', 'cherry'] as const;
export type FuturisticShipDesign = (typeof FUTURISTIC_SHIP_DESIGN_IDS)[number];

/** Legacy IDs map to the canonical production sheet presets. */
const FUTURISTIC_SHIP_DESIGN_ALIASES = {
  white: 'hunter',
  black: 'shadow',
  blue: 'comet',
  cherry: 'striker',
} as const satisfies Record<string, CanonicalFuturisticShipDesign>;

/** Resolve a stored or client-supplied ID; unknown retired values safely clear. */
export function canonicalFuturisticShipDesign(design: string | null): CanonicalFuturisticShipDesign | null {
  if (design === null) return null;
  if ((CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS as readonly string[]).includes(design)) {
    return design as CanonicalFuturisticShipDesign;
  }
  if (Object.hasOwn(FUTURISTIC_SHIP_DESIGN_ALIASES, design)) {
    return FUTURISTIC_SHIP_DESIGN_ALIASES[design as keyof typeof FUTURISTIC_SHIP_DESIGN_ALIASES];
  }
  return null;
}

/** The ships of Modern, drawn by `modern-ship-parts.ts`. */
export const MODERN_SHIP_DESIGN_IDS = ['starfighter', 'battlestar', 'scout', 'interceptor'] as const;
export type ModernShipDesign = (typeof MODERN_SHIP_DESIGN_IDS)[number];
export const DEFAULT_MODERN_SHIP_DESIGN: ModernShipDesign = 'starfighter';

/** Default hull and decal colours for each Modern/Retro ship design. */
export const MODERN_SHIP_DEFAULT_COLOURS: Readonly<Record<ModernShipDesign, { readonly hull: string; readonly decal: string }>> = {
  starfighter: { hull: '#111111', decal: '#ff8c00' },
  battlestar: { hull: '#1e78ff', decal: '#ffd400' },
  scout: { hull: '#d92b2b', decal: '#4a4f55' },
  interceptor: { hull: '#c8cfd6', decal: '#1f6b3b' },
};

export const DEFAULT_FUTURISTIC_SHIP_DESIGN: CanonicalFuturisticShipDesign = 'hunter';
