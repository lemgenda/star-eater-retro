/**
 * The signed-in account's ship appearance (design Section 10): palette
 * colours, custom colours and the fixed Futuristic WebP design, cached in
 * the browser so the ship is drawn without a request. Signed out, or a
 * Tourist, flies the configured default Retro ship.
 */
import * as z from 'zod';
import type { Profile } from '../../../shared/accounts-contract.ts';
import { baseHex, decalHex } from '../../../shared/ship-colours.ts';
import { shipAppearanceConfig } from '../../../shared/ship-appearance.ts';
import { STORAGE_KEYS } from '../persistence/storage-keys.ts';
import { isSantaShipAvailable } from '../../../shared/seasonal-ships.ts';
import { DEFAULT_FUTURISTIC_SHIP_DESIGN, FUTURISTIC_SHIP_DESIGN_IDS, type FuturisticShipDesign } from '../../../shared/ship-designs.ts';
import type { StoragePort } from '../persistence/storage-port.ts';

const LEGACY_DESIGN_IDS: Partial<Record<string, FuturisticShipDesign>> = {
  white: 'hunter',
  black: 'shadow',
  blue: 'comet',
  cherry: 'striker',
};

function cachedDesign(value: string | null): FuturisticShipDesign | null {
  if (value === null) return null;
  return LEGACY_DESIGN_IDS[value] ??
    (FUTURISTIC_SHIP_DESIGN_IDS.find((design) => design === value) ?? null);
}

const cachedSchema = z.object({
  base: z.string().nullable(),
  decal: z.string().nullable(),
  design: z.string().nullable().default(null).transform(cachedDesign),
  useDefaults: z.boolean().default(false),
});

/** The colours and fixed Futuristic design the painter draws with. */
export interface ShipLook {
  readonly hull: string;
  /** Null draws no decal. */
  readonly decal: string | null;
  readonly futuristicDesign: FuturisticShipDesign;
}

export function loadShipLook(storage: StoragePort): ShipLook {
  const cached = storage.read(STORAGE_KEYS.shipLook, cachedSchema);
  if (cached === null || cached.useDefaults) {
    return {
      hull: shipAppearanceConfig.defaults.hullColor,
      decal: shipAppearanceConfig.defaults.decalColor,
      futuristicDesign: DEFAULT_FUTURISTIC_SHIP_DESIGN,
    };
  }
  return {
    hull: baseHex(cached.base),
    decal: decalHex(cached.decal),
    futuristicDesign: cached.design === 'santa' && !isSantaShipAvailable() ? DEFAULT_FUTURISTIC_SHIP_DESIGN : cached.design ?? DEFAULT_FUTURISTIC_SHIP_DESIGN,
  };
}

/** Cache the profile's choice; null (signed out) returns to the default ship. */
export function saveShipLook(
  storage: StoragePort,
  profile: Pick<Profile, 'shipBase' | 'shipDecal' | 'shipBaseCustom' | 'shipDecalCustom' | 'futuristicDesign'> | null,
): void {
  // A custom colour wins over the palette id; the cache holds whichever applies.
  storage.write(STORAGE_KEYS.shipLook, {
    base: profile?.shipBaseCustom ?? profile?.shipBase ?? null,
    decal: profile?.shipDecalCustom ?? profile?.shipDecal ?? null,
    design: profile?.futuristicDesign ?? DEFAULT_FUTURISTIC_SHIP_DESIGN,
    useDefaults: profile === null,
  });
}
