/**
 * The signed-in account's ship appearance (design Section 10): palette
 * colours, custom colours and the fixed Futuristic WebP design, cached in
 * the browser so the ship is drawn without a request. Signed out, or a
 * Tourist, flies the configured default Retro ship.
 */
import * as z from 'zod';
import type { Profile } from '../../../shared/accounts-contract.ts';
import { baseHex, decalHex } from '../../../shared/ship-colours.ts';
import { STORAGE_KEYS } from '../persistence/storage-keys.ts';
import {
  DEFAULT_FUTURISTIC_SHIP_DESIGN,
  DEFAULT_MODERN_SHIP_DESIGN,
  FUTURISTIC_SHIP_DESIGN_IDS,
  MODERN_SHIP_DEFAULT_COLOURS,
  MODERN_SHIP_DESIGN_IDS,
  type FuturisticShipDesign,
  type ModernShipDesign,
} from '../../../shared/ship-designs.ts';
import {
  DEFAULT_WEAPON_COLOURS,
  DEFAULT_WEAPON_EFFECTS,
  SANTA_WEAPONS,
  weaponColoursSchema,
  weaponEffectsSchema,
  type DrawnWeapons,
  type WeaponColours,
  type WeaponEffects,
} from '../../../shared/weapon-loadout.ts';
import { isSantaShipAvailable } from '../../../shared/seasonal-ships.ts';
import type { VisualStyleId } from '../../../shared/visual-styles.ts';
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
  modernDesign: z.enum(MODERN_SHIP_DESIGN_IDS).nullable().catch(null),
  weaponColours: weaponColoursSchema.nullable().catch(null),
  weaponEffects: weaponEffectsSchema.nullable().catch(null),
  useDefaults: z.boolean().default(false),
});

/** The colours and fixed Futuristic design the painter draws with. */
export interface ShipLook {
  readonly hull: string;
  /** Null draws no decal. */
  readonly decal: string | null;
  readonly futuristicDesign: FuturisticShipDesign;
  readonly modernDesign: ModernShipDesign;
  /** The player's own choice; `drawnWeapons` says what is really shown. */
  readonly weaponColours: WeaponColours;
  readonly weaponEffects: WeaponEffects;
}

/** Whether the seasonal Santa ship is on screen; Retro has none. */
export const fliesSanta = (look: ShipLook, style: VisualStyleId, now: Date = new Date()): boolean =>
  style !== 'retro' && look.futuristicDesign === 'santa' && isSantaShipAvailable(now);

/** Santa in season has a fixed loadout; Modern uses the chosen colours; the rest follows the decal. */
export function drawnWeapons(look: ShipLook, style: VisualStyleId, now: Date = new Date()): DrawnWeapons {
  if (fliesSanta(look, style, now)) return SANTA_WEAPONS;
  const { decal, weaponEffects } = look;
  const own = style === 'modern' ? look.weaponColours : DEFAULT_WEAPON_COLOURS;
  return {
    blaster: { colour: own.blaster ?? decal, effect: weaponEffects.blaster },
    beams: [{ colour: own.beam ?? decal, effect: weaponEffects.beam }],
    ion: { colour: own.ion ?? decal, effect: weaponEffects.ion },
  };
}

export function loadShipLook(storage: StoragePort): ShipLook {
  const cached = storage.read(STORAGE_KEYS.shipLook, cachedSchema);
  if (cached === null || cached.useDefaults) {
    const defaults = MODERN_SHIP_DEFAULT_COLOURS[DEFAULT_MODERN_SHIP_DESIGN];
    return {
      hull: defaults.hull,
      decal: defaults.decal,
      futuristicDesign: DEFAULT_FUTURISTIC_SHIP_DESIGN,
      modernDesign: DEFAULT_MODERN_SHIP_DESIGN,
      weaponColours: DEFAULT_WEAPON_COLOURS,
      weaponEffects: DEFAULT_WEAPON_EFFECTS,
    };
  }
  const modernDesign = cached.modernDesign ?? DEFAULT_MODERN_SHIP_DESIGN;
  const defaults = MODERN_SHIP_DEFAULT_COLOURS[modernDesign];
  return {
    hull: cached.base === null ? defaults.hull : baseHex(cached.base),
    decal: cached.decal === null ? defaults.decal : decalHex(cached.decal),
    futuristicDesign: cached.design ?? DEFAULT_FUTURISTIC_SHIP_DESIGN,
    modernDesign,
    weaponColours: cached.weaponColours ?? DEFAULT_WEAPON_COLOURS,
    weaponEffects: cached.weaponEffects ?? DEFAULT_WEAPON_EFFECTS,
  };
}

/** Cache the profile's choice; null (signed out) returns to the default ship. */
export function saveShipLook(
  storage: StoragePort,
  profile: Pick<Profile, 'shipBase' | 'shipDecal' | 'shipBaseCustom' | 'shipDecalCustom' | 'futuristicDesign' | 'modernDesign' | 'weaponColours' | 'weaponEffects'> | null,
): void {
  // A custom colour wins over the palette id; the cache holds whichever applies.
  storage.write(STORAGE_KEYS.shipLook, {
    base: profile?.shipBaseCustom ?? profile?.shipBase ?? null,
    decal: profile?.shipDecalCustom ?? profile?.shipDecal ?? null,
    design: profile?.futuristicDesign ?? DEFAULT_FUTURISTIC_SHIP_DESIGN,
    modernDesign: profile?.modernDesign ?? null,
    weaponColours: profile?.weaponColours ?? null,
    weaponEffects: profile?.weaponEffects ?? null,
    useDefaults: profile === null,
  });
}
