/**
 * Futuristic ship presets are the top-down layered sheets in sandbox/assets.
 * Each preset is one 10-column x 6-row sheet; profile values select the preset,
 * while each ship part keeps its own independent progression variation.
 */
export const FUTURISTIC_SHIP_DESIGN_IDS = ['comet', 'hunter', 'shadow', 'striker', 'thunder', 'white', 'black', 'blue', 'cherry'] as const;
export type FuturisticShipDesign = (typeof FUTURISTIC_SHIP_DESIGN_IDS)[number];
export const DEFAULT_FUTURISTIC_SHIP_DESIGN: FuturisticShipDesign = 'hunter';
