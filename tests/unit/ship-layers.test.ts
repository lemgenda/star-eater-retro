/**
 * The modular ship's layer model (spec 20.7, prompt pack Stage 7):
 * tier-to-variation mapping, mount visibility per milestone, tint per
 * layer, draw order, run reset, and the campaign's base layers.
 */
import { describe, expect, it } from 'vitest';
import { usesForRank } from '../../js/modules/mastery/mastery-curve.ts';
import { recordUse } from '../../js/modules/mastery/mastery-tracker.ts';
import { campaignEnd } from '../../js/modules/progression/level-planner.ts';
import { INNER_WING_RANK, LAYER_TINT, shipLayers, THIRD_NOSE_RANK, variationOf, type ShipLayer } from '../../js/modules/render/ship-layers.ts';
import { MOUNT_IDS, MOUNT_TABLES, SHIP_LAYER_IDS, type ShipLayerId } from '../../js/modules/render/ship-mounts.ts';
import type { World } from '../../js/modules/world/types.ts';
import { VISUAL_STYLE_IDS } from '../../shared/visual-styles.ts';
import { config, newWorld } from '../helpers/world.ts';

const cfg = config();
const ENDLESS_START = campaignEnd(cfg) + 1;

const endlessWorld = (): World => newWorld({ mode: 'endless', startLevel: ENDLESS_START });

function layerOf(w: World, id: ShipLayerId): ShipLayer {
  const layer = shipLayers(w).find((l) => l.id === id);
  if (layer === undefined) throw new Error(`no layer ${id}`);
  return layer;
}

const blasterRank = (w: World, rank: number): void => {
  recordUse(w, 'blasterShots', usesForRank(cfg.arsenal.starBlaster.stats.damage, rank) - w.run.mastery.counters.blasterShots);
};

describe('layer order and colours', () => {
  it('draws engine glow, engine, beam weapon, hull, projectile weapon, decal, shield, back to front', () => {
    expect(shipLayers(endlessWorld()).map((l) => l.id)).toEqual([
      'engineGlow',
      'engine',
      'beamWeapon',
      'hull',
      'projectileWeapon',
      'decal',
      'shield',
    ]);
    expect(SHIP_LAYER_IDS).toHaveLength(7);
  });

  it('tints hull, shield and engine with the hull colour, weapons and the decal with the decal colour', () => {
    expect(LAYER_TINT).toEqual({
      engineGlow: 'hull',
      engine: 'hull',
      beamWeapon: 'decal',
      hull: 'hull',
      projectileWeapon: 'decal',
      decal: 'decal',
      shield: 'hull',
    });
    for (const layer of shipLayers(endlessWorld())) expect(layer.tint).toBe(LAYER_TINT[layer.id]);
  });

  it('has a mount table per style with every mount', () => {
    for (const style of VISUAL_STYLE_IDS) expect(Object.keys(MOUNT_TABLES[style]).sort()).toEqual([...MOUNT_IDS].sort());
  });
});

describe('tier to variation', () => {
  it('maps a share of the way to variations 0 to 9', () => {
    expect([0, 0.05, 0.1, 0.55, 0.9, 1].map(variationOf)).toEqual([0, 0, 1, 5, 9, 9]);
    expect(variationOf(-1)).toBe(0);
  });

  it('follows Structural Integrity for the hull, the Capacitor for the shield and the Rear Jets for the engine', () => {
    const w = endlessWorld();
    w.run.components.structuralIntegrity = 5;
    recordUse(w, 'shieldSeconds', usesForRank(cfg.arsenal.capacitor.stats.shieldCapacity, 3));
    recordUse(w, 'thrustSeconds', usesForRank(cfg.arsenal.rearJets.stats.speedFactor, 7));
    expect(layerOf(w, 'hull').variation).toBe(5);
    expect(layerOf(w, 'shield').variation).toBe(3);
    expect(layerOf(w, 'engine').variation).toBe(7);
    w.run.components.structuralIntegrity = cfg.endless.components.structuralIntegrity.levels;
    expect(layerOf(w, 'hull').variation).toBe(9);
  });

  it('follows the damage rank for the weapons', () => {
    const w = endlessWorld();
    blasterRank(w, 4);
    recordUse(w, 'beamEnergy', usesForRank(cfg.arsenal.noseBeam.stats.damagePerSecond, 6));
    expect(layerOf(w, 'projectileWeapon').variation).toBe(4);
    expect(layerOf(w, 'beamWeapon').variation).toBe(6);
  });
});

describe('mounts and visibility', () => {
  it('adds the inner-wing blasters at damage rank 3 and the third nose blaster at rank 10', () => {
    const w = endlessWorld();
    expect(layerOf(w, 'projectileWeapon').mounts).toEqual(['noseBlaster']);
    blasterRank(w, INNER_WING_RANK);
    expect(layerOf(w, 'projectileWeapon').mounts).toEqual(['noseBlaster', 'innerWingLeft', 'innerWingRight']);
    blasterRank(w, THIRD_NOSE_RANK);
    expect(layerOf(w, 'projectileWeapon').mounts).toEqual(['noseBlaster', 'innerWingLeft', 'innerWingRight', 'thirdNoseBlaster']);
  });

  it('shows the beam weapon once the Alien Laser is collected, with wing-tip lasers at the Dual Laser', () => {
    const w = endlessWorld();
    expect(layerOf(w, 'beamWeapon').visible).toBe(false);
    w.run.components.alienLaser = 1;
    expect(layerOf(w, 'beamWeapon')).toMatchObject({ visible: true, mounts: ['beamEmitter'] });
    w.run.mastery.badges.add(cfg.arsenal.noseBeam.dualLaser.badge);
    expect(layerOf(w, 'beamWeapon').mounts).toEqual(['beamEmitter', 'wingTipLeft', 'wingTipRight']);
  });

  it('shows the engine glow only while thrusting and the shield only while it is up', () => {
    const w = endlessWorld();
    expect(layerOf(w, 'engineGlow').visible).toBe(false);
    w.player.thrust = 1;
    expect(layerOf(w, 'engineGlow')).toMatchObject({ visible: true, animation: 'thrust' });
    expect(layerOf(w, 'shield').visible).toBe(false);
    w.powers.shield.status = 'active';
    expect(layerOf(w, 'shield').visible).toBe(true);
  });

  it('follows the beam cycle in its animation state', () => {
    const w = endlessWorld();
    w.run.components.alienLaser = 1;
    expect(layerOf(w, 'beamWeapon').animation).toBe('idle');
    w.run.arsenal.beam.status = 'firing';
    expect(layerOf(w, 'beamWeapon').animation).toBe('firing');
    w.run.arsenal.beam.status = 'locked';
    expect(layerOf(w, 'beamWeapon').animation).toBe('cooldown');
  });

  it('hides every layer once the ship is destroyed', () => {
    const w = endlessWorld();
    w.player.lives = 0;
    expect(shipLayers(w).some((l) => l.visible)).toBe(false);
  });
});

describe('campaign and run reset', () => {
  it('shows the base variation of every layer and no milestone mount in the campaign (D-13)', () => {
    const w = newWorld({ startLevel: 74 });
    w.run.arsenal.blaster = true;
    recordUse(w, 'blasterShots', 1_000_000);
    for (const layer of shipLayers(w)) expect(layer.variation).toBe(0);
    expect(layerOf(w, 'projectileWeapon')).toMatchObject({ visible: true, mounts: ['noseBlaster'] });
    expect(layerOf(w, 'beamWeapon').visible).toBe(false);
  });

  it('starts a new Endless run at the base layers', () => {
    const w = endlessWorld();
    w.run.components.structuralIntegrity = 8;
    blasterRank(w, 10);
    expect(layerOf(w, 'hull').variation).toBe(8);
    const next = endlessWorld();
    for (const layer of shipLayers(next)) expect(layer.variation).toBe(0);
    expect(layerOf(next, 'projectileWeapon').mounts).toEqual(['noseBlaster']);
  });
});
