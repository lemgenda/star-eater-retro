/**
 * The modular ship's layer model (spec 20.7, prompt pack Stage 7). Each
 * frame it is derived from the world: component levels, mastery ranks
 * and unlocks; it is never stored, so it cannot drift from the run.
 * Every layer has a variation 0 to 9 (variation 1 to 10 on the art
 * sheets), a visibility, an animation state, the colour it takes and
 * the weapon mounts it shows. The campaign shows the base variation of
 * every layer and no milestone mount (D-13).
 */
import { isShielded } from '../combat/damage.ts';
import { MASTERY_RANKS } from '../config/arsenal-schema.ts';
import { masteryRank } from '../mastery/mastery-curve.ts';
import { hasNoseBeam } from '../weapons/nose-beam.ts';
import type { World } from '../world/types.ts';
import { SHIP_LAYER_IDS, type MountId, type ShipLayerId } from './ship-mounts.ts';

/** Variations per layer (prompt pack Section 11). */
const VARIATIONS = 10;

/** Which of the ship's two colours a layer takes (spec 20.7). */
export type LayerTint = 'hull' | 'decal';

type LayerAnimation = 'idle' | 'thrust' | 'firing' | 'cooldown' | 'active';

export interface ShipLayer {
  readonly id: ShipLayerId;
  readonly variation: number;
  readonly visible: boolean;
  readonly animation: LayerAnimation;
  readonly tint: LayerTint;
  readonly mounts: readonly MountId[];
}

/** Hull, shield and engine take the hull colour; weapons and their effects the decal colour. */
export const LAYER_TINT: Readonly<Record<ShipLayerId, LayerTint>> = {
  engineGlow: 'hull',
  engine: 'hull',
  beamWeapon: 'decal',
  hull: 'hull',
  projectileWeapon: 'decal',
  decal: 'decal',
  shield: 'hull',
};

/** A share of the way, 0 to 1, as a variation 0 to 9; the top share shows the last variation. */
export const variationOf = (share: number): number => Math.min(VARIATIONS - 1, Math.max(0, Math.floor(share * VARIATIONS)));

/** Projectile damage ranks that add the inner-wing and the third nose blasters (spec 20.6). */
export const INNER_WING_RANK = 3;
export const THIRD_NOSE_RANK = 10;

/** What drives each layer: a component level or a mastery rank, as ranks 0 to 10. */
interface Ranks {
  readonly hull: number;
  readonly shield: number;
  readonly engine: number;
  readonly projectile: number;
  readonly beam: number;
}

const NO_RANKS: Ranks = { hull: 0, shield: 0, engine: 0, projectile: 0, beam: 0 };

/**
 * Hull: Structural Integrity level; shield: the Capacitor's rank; engine:
 * the Rear Jets' rank (P-14); weapons: their damage track's rank. Endless
 * only; the campaign keeps every layer at its base (D-13).
 */
function ranks(world: World): Ranks {
  if (world.run.mode !== 'endless') return NO_RANKS;
  const a = world.config.arsenal;
  const c = world.run.mastery.counters;
  const structural = world.config.endless.components.structuralIntegrity;
  return {
    hull: (MASTERY_RANKS * world.run.components.structuralIntegrity) / structural.levels,
    shield: masteryRank(a.capacitor.stats.shieldCapacity, c.shieldSeconds),
    engine: masteryRank(a.rearJets.stats.speedFactor, c.thrustSeconds),
    projectile: masteryRank(a.starBlaster.stats.damage, c.blasterShots),
    beam: masteryRank(a.noseBeam.stats.damagePerSecond, c.beamEnergy),
  };
}

const playing = (world: World): boolean => world.player.lives > 0;

function projectileMounts(world: World, damageRank: number): MountId[] {
  const mounts: MountId[] = ['noseBlaster'];
  if (world.run.mode !== 'endless') return mounts;
  if (damageRank >= INNER_WING_RANK) mounts.push('innerWingLeft', 'innerWingRight');
  if (damageRank >= THIRD_NOSE_RANK) mounts.push('thirdNoseBlaster');
  return mounts;
}

function beamMounts(world: World): MountId[] {
  const mounts: MountId[] = ['beamEmitter'];
  if (world.run.mastery.badges.has(world.config.arsenal.noseBeam.dualLaser.badge)) mounts.push('wingTipLeft', 'wingTipRight');
  return mounts;
}

function beamAnimation(world: World): LayerAnimation {
  const status = world.run.arsenal.beam.status;
  if (status === 'firing') return 'firing';
  return status === 'ready' ? 'idle' : 'cooldown';
}

/** The ship's layers back to front, as they stand this frame. */
export function shipLayers(world: World): ShipLayer[] {
  const p = world.player;
  const r = ranks(world);
  const alive = playing(world);
  const thrusting = p.thrust > 0;
  const layer = (id: ShipLayerId, level: number, visible: boolean, animation: LayerAnimation, mounts: readonly MountId[] = []): ShipLayer => ({
    id,
    variation: variationOf(level / MASTERY_RANKS),
    visible: alive && visible,
    animation,
    tint: LAYER_TINT[id],
    mounts,
  });
  const byId: Record<ShipLayerId, ShipLayer> = {
    engineGlow: layer('engineGlow', r.engine, thrusting, thrusting ? 'thrust' : 'idle', ['engineNozzle']),
    engine: layer('engine', r.engine, true, thrusting ? 'thrust' : 'idle', ['engineNozzle']),
    beamWeapon: layer('beamWeapon', r.beam, hasNoseBeam(world), beamAnimation(world), beamMounts(world)),
    hull: layer('hull', r.hull, true, 'idle'),
    projectileWeapon: layer('projectileWeapon', r.projectile, world.run.arsenal.blaster, 'idle', projectileMounts(world, r.projectile)),
    decal: layer('decal', r.hull, true, 'idle'),
    shield: layer('shield', r.shield, isShielded(world), 'active'),
  };
  return SHIP_LAYER_IDS.map((id) => byId[id]);
}
