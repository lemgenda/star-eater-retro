/**
 * Production adapter from simulation state to the shared ship presentation
 * contract. Progression and combat remain owned by the World; the shared
 * builder is also consumed by the sandbox so visual layer rules cannot drift.
 */
import type { ShipLook } from '../accounts/ship-look.ts';
import { isShielded } from '../combat/damage.ts';
import { masteryRank } from '../mastery/mastery-curve.ts';
import { hasMilestone } from '../mastery/mastery-tracker.ts';
import { tracksFor } from '../mastery/mastery-tracks.ts';
import { withLent } from '../mastery/lent-mastery.ts';
import { hasNoseBeam } from '../weapons/nose-beam.ts';
import type { World } from '../world/types.ts';
import type { VisualStyleId } from '../../../shared/visual-styles.ts';
import type { MasteryCounter } from '../../../shared/progress-contract.ts';
import {
  buildShipPresentation,
  variationFor,
  type LayerAnimation,
  type ShipLayer,
} from '../../../shared/ship-presentation.ts';

export {
  SHIP_LAYER_IDS,
  LAYER_COLOUR,
  variationFor,
  type ShipLayer,
  type ShipLayerId,
} from '../../../shared/ship-presentation.ts';

const endless = (world: World): boolean => world.run.mode === 'endless';

/** The rank of one track in the run; 0 outside Endless, where base stats apply. */
function trackRank(world: World, counter: MasteryCounter, stat: string): number {
  if (!endless(world)) return 0;
  const ref = tracksFor(world.config, counter).find((t) => t.stat === stat);
  if (ref === undefined) return 0;
  return masteryRank(ref.track, withLent(world, ref.track, world.run.mastery.counters[counter]), world.config.arsenal.masteryRanks, world.config.arsenal.masteryRankExponent);
}

/** All stat ranks for one use counter, keyed by the stat id. */
function trackRanks(world: World, counter: MasteryCounter): Record<string, number> {
  return Object.fromEntries(tracksFor(world.config, counter).map((ref) => [
    ref.stat,
    trackRank(world, counter, ref.stat),
  ]));
}

/** The Structural Integrity level expressed on the shared 1-to-10 variation scale. */
function hullRank(world: World): number {
  if (!endless(world)) return 0;
  const steps = world.config.endless.components.structuralIntegrity.steps;
  return steps > 0 ? (10 * world.run.components.structuralIntegrity) / steps : 0;
}

/** Which of the ten beam sizes the run has reached, as the beam emitter on the ship shows. */
export const beamSize = (world: World): number => variationFor(trackRank(world, 'beamEnergy', 'damagePerSecond'));

function beamAnimation(world: World): LayerAnimation {
  const beam = world.run.arsenal.beam;
  if (beam.status === 'firing') return 'firing';
  if (beam.status === 'locked') return 'locked';
  return beam.status === 'cooldown' ? 'cooling' : 'idle';
}

/** The ship's layers this frame, in the canonical shared draw order. */
export function shipLayers(world: World, look: ShipLook, style: VisualStyleId = 'modern'): ShipLayer[] {
  const blasterTracks = trackRanks(world, 'blasterShots');
  const beamTracks = trackRanks(world, 'beamEnergy');
  const ionTracks = trackRanks(world, 'ionPulses');
  const beamDamageRank = beamTracks['damagePerSecond'] ?? 0;
  const blasterDamageRank = blasterTracks['damage'] ?? 0;
  const ionCoreRank = ionTracks['damage'] ?? 0;
  return buildShipPresentation({
    style,
    hullColour: look.hull,
    decalColour: look.decal,
    engineRank: trackRank(world, 'thrustSeconds', 'speed'),
    hullRank: hullRank(world),
    beamRank: beamDamageRank,
    blasterRank: blasterDamageRank,
    ionCoreRank,
    shieldRank: trackRank(world, 'shieldSeconds', 'capacity'),
    beamVisible: hasNoseBeam(world),
    beamAnimation: beamAnimation(world),
    blasterVisible: world.run.arsenal.blaster,
    blasterAnimation: world.run.arsenal.cooldown > 0 ? 'firing' : 'idle',
    shieldVisible: isShielded(world),
    thrusting: world.player.thrust > 0,
    hullHit: world.player.sinceHit < world.config.rules.player.invulnerability,
    blasterTracks,
    beamTracks,
    innerWingBlasters: endless(world) && hasMilestone(world, 'blasterShots', 'innerWingBlasters'),
    thirdNoseBlaster: endless(world) && hasMilestone(world, 'blasterShots', 'thirdNoseBlaster'),
    wingTipLasers: endless(world) && hasMilestone(world, 'beamEnergy', 'dualLaser'),
  });
}
