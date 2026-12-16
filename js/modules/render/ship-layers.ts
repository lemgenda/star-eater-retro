/**
 * The modular player ship as layers (spec 20.6, prompt pack Part III
 * Section 11). The model is derived from world state every frame: the
 * component levels, mastery ranks and unlocks of the run. It is never
 * stored, so it cannot drift from the simulation, and a new run starts
 * from the base layers by itself. The campaign always shows the base
 * layers, as it always uses the base stats.
 */
import type { ShipLook } from '../accounts/ship-look.ts';
import { isShielded } from '../combat/damage.ts';
import { masteryRank } from '../mastery/mastery-curve.ts';
import { hasMilestone } from '../mastery/mastery-tracker.ts';
import { tracksFor } from '../mastery/mastery-tracks.ts';
import { hasNoseBeam } from '../weapons/nose-beam.ts';
import type { World } from '../world/types.ts';
import type { VisualStyleId } from '../../../shared/visual-styles.ts';
import type { MasteryCounter } from '../../../shared/progress-contract.ts';

/** The layers, back to front: the draw order of Part III, Section 11. */
export const SHIP_LAYER_IDS = ['engineGlow', 'engine', 'beamWeapon', 'hull', 'projectileWeapon', 'decal', 'shield'] as const;
export type ShipLayerId = (typeof SHIP_LAYER_IDS)[number];

/** Which of the player's two colours a layer takes (Section 11). */
export type LayerColour = 'hull' | 'decal';
export const LAYER_COLOUR = {
  engineGlow: 'hull',
  engine: 'hull',
  beamWeapon: 'decal',
  hull: 'hull',
  projectileWeapon: 'decal',
  decal: 'decal',
  shield: 'hull',
} as const satisfies Record<ShipLayerId, LayerColour>;

/** Parts a weapon layer carries at its own mounts, added by rank milestones. */
export type MountModuleId = 'noseBlasters' | 'innerWingBlasters' | 'thirdNoseBlaster' | 'noseEmitter' | 'wingTipLasers';

/** What a layer is doing this frame, for its animation. */
type LayerAnimation = 'idle' | 'thrusting' | 'firing' | 'cooling' | 'locked' | 'raised' | 'hit';

/** Variations per layer, 1 (base) to 10 (best) (P-16). */
const LAYER_VARIATIONS = 10;

/**
 * One part of a weapon layer: a mount module (`noseBlasters`, ...) or the
 * module of one of the weapon's other tracks, named by its stat
 * (`fireInterval`, `range`, ...), each with its own variation.
 */
interface ShipModule {
  /** A `MountModuleId`, or the stat key of a track. */
  readonly id: string;
  readonly variation: number;
}

export interface ShipLayer {
  readonly id: ShipLayerId;
  /** 1 to 10. */
  readonly variation: number;
  readonly visible: boolean;
  readonly animation: LayerAnimation;
  /** The colour the layer is tinted with; null where the decal colour is unset (the layer's own default applies). */
  readonly tint: string | null;
  readonly modules: readonly ShipModule[];
}

/** The variation a rank or level (0 to 10) shows: ranks 0 and 1 both show 1, rank 10 shows 10 (P-16). */
export const variationFor = (rank: number): number => Math.min(LAYER_VARIATIONS, Math.max(1, Math.floor(rank)));

const endless = (world: World): boolean => world.run.mode === 'endless';

/** The rank of one track in the run; 0 outside Endless, where the base stats apply. */
function trackRank(world: World, counter: MasteryCounter, stat: string): number {
  if (!endless(world)) return 0;
  const ref = tracksFor(world.config, counter).find((t) => t.stat === stat);
  if (ref === undefined) return 0;
  return masteryRank(ref.track, world.run.mastery.counters[counter], world.config.arsenal.masteryRanks);
}

/** The Structural Integrity level as a rank of 10. */
function hullRank(world: World): number {
  if (!endless(world)) return 0;
  const steps = world.config.endless.components.structuralIntegrity.steps;
  return steps > 0 ? (LAYER_VARIATIONS * world.run.components.structuralIntegrity) / steps : 0;
}

/** The modules of a weapon's tracks other than the one driving its layer. */
function trackModules(world: World, counter: MasteryCounter, driver: string): ShipModule[] {
  return tracksFor(world.config, counter)
    .filter((ref) => ref.stat !== driver)
    .map((ref) => ({ id: ref.stat, variation: variationFor(trackRank(world, counter, ref.stat)) }));
}

/** Mount modules the run has unlocked; the campaign shows only the first. */
function mountModules(world: World, counter: MasteryCounter, base: MountModuleId, unlocks: readonly (readonly [MountModuleId, string])[], variation: number): ShipModule[] {
  const ids: MountModuleId[] = [base];
  if (endless(world)) for (const [id, milestone] of unlocks) if (hasMilestone(world, counter, milestone)) ids.push(id);
  return ids.map((id) => ({ id, variation }));
}

function beamAnimation(world: World): LayerAnimation {
  const beam = world.run.arsenal.beam;
  if (beam.status === 'firing') return 'firing';
  if (beam.status === 'locked') return 'locked';
  return beam.status === 'cooldown' ? 'cooling' : 'idle';
}

/** The ship's layers this frame, in draw order. */
export function shipLayers(world: World, look: ShipLook, style: VisualStyleId = 'modern'): ShipLayer[] {
  const pl = world.player;
  const arsenal = world.run.arsenal;
  const engine = variationFor(trackRank(world, 'thrustSeconds', 'speed'));
  const blaster = variationFor(trackRank(world, 'blasterShots', 'damage'));
  const beam = variationFor(trackRank(world, 'beamEnergy', 'damagePerSecond'));
  const tint = (id: ShipLayerId): string | null => {
    if (style === 'futuristic') return null;
    if (style === 'retro') return look.hull;
    return LAYER_COLOUR[id] === 'hull' ? look.hull : look.decal;
  };
  const layer = (id: ShipLayerId, variation: number, visible: boolean, animation: LayerAnimation, modules: readonly ShipModule[] = []): ShipLayer => ({
    id,
    variation,
    visible,
    animation,
    tint: tint(id),
    modules,
  });
  const thrusting = pl.thrust > 0;
  return [
    layer('engineGlow', engine, thrusting, thrusting ? 'thrusting' : 'idle'),
    layer('engine', engine, true, thrusting ? 'thrusting' : 'idle'),
    layer('beamWeapon', beam, hasNoseBeam(world), beamAnimation(world), [
      ...mountModules(world, 'beamEnergy', 'noseEmitter', [['wingTipLasers', 'dualLaser']], beam),
      ...trackModules(world, 'beamEnergy', 'damagePerSecond'),
    ]),
    layer('hull', variationFor(hullRank(world)), true, pl.sinceHit < world.config.rules.player.invulnerability ? 'hit' : 'idle'),
    layer('projectileWeapon', blaster, arsenal.blaster, arsenal.cooldown > 0 ? 'firing' : 'idle', [
      ...mountModules(
        world,
        'blasterShots',
        'noseBlasters',
        [
          ['innerWingBlasters', 'innerWingBlasters'],
          ['thirdNoseBlaster', 'thirdNoseBlaster'],
        ],
        blaster,
      ),
      ...trackModules(world, 'blasterShots', 'damage'),
    ]),
    layer('decal', 1, style === 'retro' || look.decal !== null, 'idle'),
    layer('shield', variationFor(trackRank(world, 'shieldSeconds', 'capacity')), isShielded(world), 'raised'),
  ];
}
