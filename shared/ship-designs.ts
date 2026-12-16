/**
 * The four fixed Futuristic ship designs supplied by the sandbox sprite
 * sheets. The IDs are persisted in the player profile and select a complete
 * pre-rendered design; they are not colour presets.
 */
import { shipAppearanceConfig } from './ship-appearance.ts';

export const FUTURISTIC_SHIP_DESIGN_IDS = ['white', 'black', 'blue', 'cherry'] as const;
export type FuturisticShipDesign = (typeof FUTURISTIC_SHIP_DESIGN_IDS)[number];

export const DEFAULT_FUTURISTIC_SHIP_DESIGN: FuturisticShipDesign = shipAppearanceConfig.defaults.futuristicDesign;
