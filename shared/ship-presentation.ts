/**
 * Framework- and simulation-independent ship presentation model.
 *
 * The game renderer and the ship workbench/sandbox consume this contract.
 * It contains no canvas, DOM, world or persistence dependencies: callers
 * translate their own progression state into ranks and unlock flags.
 */
import type { VisualStyleId } from './visual-styles.ts';

export const SHIP_LAYER_IDS = ['engineGlow', 'engine', 'beamWeapon', 'hull', 'projectileWeapon', 'ionCore', 'decal', 'shield'] as const;

/** Futuristic sheet rows drawn back-to-front; exhaust glow and decals are not sheet rows. */
export const FUTURISTIC_SHEET_LAYER_ORDER = [
  // Defensive and propulsion layers sit behind the hull; weapons and the
  // exposed ion core render above it so the hull cannot occlude emitters.
  { id: 'shield', row: 1 },
  { id: 'engine', row: 2 },
  { id: 'hull', row: 0 },
  { id: 'projectileWeapon', row: 3 },
  { id: 'beamWeapon', row: 4 },
  { id: 'ionCore', row: 5 },
] as const;
export type ShipLayerId = (typeof SHIP_LAYER_IDS)[number];
type LayerColour = 'hull' | 'decal';
export type MountModuleId = 'noseBlasters' | 'innerWingBlasters' | 'thirdNoseBlaster' | 'noseEmitter' | 'wingTipLasers';
export type LayerAnimation = 'idle' | 'thrusting' | 'firing' | 'cooling' | 'locked' | 'raised' | 'hit';

export const LAYER_COLOUR = {
  engineGlow: 'hull',
  engine: 'hull',
  beamWeapon: 'decal',
  hull: 'hull',
  projectileWeapon: 'decal',
  ionCore: 'hull',
  decal: 'decal',
  shield: 'hull',
} as const satisfies Record<ShipLayerId, LayerColour>;

const LAYER_VARIATIONS = 10;
export const variationFor = (rank: number): number =>
  Math.min(LAYER_VARIATIONS, Math.max(1, Math.floor(rank)));

interface ShipModule {
  readonly id: string;
  readonly variation: number;
}

export interface ShipLayer {
  readonly id: ShipLayerId;
  readonly variation: number;
  readonly visible: boolean;
  readonly animation: LayerAnimation;
  readonly tint: string | null;
  readonly modules: readonly ShipModule[];
}

export interface ShipPresentationInput {
  readonly style: VisualStyleId;
  readonly hullColour: string;
  readonly decalColour: string | null;
  readonly engineRank: number;
  readonly hullRank: number;
  readonly beamRank: number;
  readonly blasterRank: number;
  readonly ionCoreRank: number;
  readonly shieldRank: number;
  readonly beamVisible: boolean;
  readonly beamAnimation: LayerAnimation;
  readonly blasterVisible: boolean;
  readonly blasterAnimation: LayerAnimation;
  readonly shieldVisible: boolean;
  readonly thrusting: boolean;
  readonly hullHit: boolean;
  readonly blasterTracks: Readonly<Record<string, number>>;
  readonly beamTracks: Readonly<Record<string, number>>;
  readonly innerWingBlasters: boolean;
  readonly thirdNoseBlaster: boolean;
  readonly wingTipLasers: boolean;
}

function trackModules(tracks: Readonly<Record<string, number>>, driver: string): ShipModule[] {
  return Object.entries(tracks)
    .filter(([id]) => id !== driver)
    .map(([id, rank]) => ({ id, variation: variationFor(rank) }));
}

/** Build the canonical back-to-front layer model from caller-owned progression state. */
export function buildShipPresentation(input: ShipPresentationInput): ShipLayer[] {
  const tint = (id: ShipLayerId): string | null => {
    if (input.style === 'futuristic') return null;
    if (input.style === 'retro') return input.hullColour;
    return LAYER_COLOUR[id] === 'hull' ? input.hullColour : input.decalColour;
  };
  const layer = (
    id: ShipLayerId,
    rank: number,
    visible: boolean,
    animation: LayerAnimation,
    modules: readonly ShipModule[] = [],
  ): ShipLayer => ({
    id,
    variation: variationFor(rank),
    visible,
    animation,
    tint: tint(id),
    modules,
  });
  const blasterMounts: ShipModule[] = input.innerWingBlasters
    ? [{ id: 'innerWingBlasters', variation: variationFor(input.blasterRank) }]
    : [{ id: 'noseBlasters', variation: variationFor(input.blasterRank) }];
  if (input.thirdNoseBlaster) blasterMounts.push({ id: 'thirdNoseBlaster', variation: variationFor(input.blasterRank) });
  const beamMounts: ShipModule[] = input.wingTipLasers
    ? [{ id: 'wingTipLasers', variation: variationFor(input.beamRank) }]
    : [{ id: 'noseEmitter', variation: variationFor(input.beamRank) }];
  return [
    layer('engineGlow', input.engineRank, input.thrusting, input.thrusting ? 'thrusting' : 'idle'),
    layer('engine', input.engineRank, true, input.thrusting ? 'thrusting' : 'idle'),
    layer('beamWeapon', input.beamRank, input.beamVisible, input.beamAnimation, [
      ...beamMounts,
      ...trackModules(input.beamTracks, 'damagePerSecond'),
    ]),
    layer('hull', input.hullRank, true, input.hullHit ? 'hit' : 'idle'),
    layer('projectileWeapon', input.blasterRank, input.blasterVisible, input.blasterAnimation, [
      ...blasterMounts,
      ...trackModules(input.blasterTracks, 'damage'),
    ]),
    layer('ionCore', input.ionCoreRank, true, 'idle'),
    layer('decal', 1, input.style === 'retro' || input.decalColour !== null, 'idle'),
    layer('shield', input.shieldRank, input.shieldVisible, 'raised'),
  ];
}
