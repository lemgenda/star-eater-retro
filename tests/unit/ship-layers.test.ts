/**
 * The modular ship layer model (spec 20.6, prompt pack Stage 7): variations
 * from levels and ranks, mount modules from milestones, tints per layer,
 * draw order, run reset and the campaign's base layers.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ShipLook } from '../../js/modules/accounts/ship-look.ts';
import { recordUse, EMPTY_HANGAR } from '../../js/modules/mastery/mastery-tracker.ts';
import { campaignEnd } from '../../js/modules/progression/level-planner.ts';
import { LAYER_COLOUR, SHIP_LAYER_IDS, shipLayers, variationFor, type ShipLayer, type ShipLayerId } from '../../js/modules/render/ship-layers.ts';
import { MOUNT_TABLES, shipToArena } from '../../js/modules/render/ship-mounts.ts';
import { centeredShipModuleMount } from '../../shared/ship-mount-geometry.ts';
import { startRun } from '../../js/modules/simulation/simulation.ts';
import type { World } from '../../js/modules/world/types.ts';
import { VISUAL_STYLE_IDS } from '../../shared/visual-styles.ts';
import { config, newWorld } from '../helpers/world.ts';
import { STANDARD_WEAPONS } from '../helpers/ship-look.ts';

const LOOK: ShipLook = { hull: '#dcc300', decal: '#ff2299', futuristicDesign: 'white', ...STANDARD_WEAPONS };
const arsenal = config().arsenal;
const ENDLESS_START = campaignEnd(config()) + 1;

const endlessWorld = (): World => newWorld({ mode: 'endless', startLevel: ENDLESS_START });

function layerOf(w: World, id: ShipLayerId, look: ShipLook = LOOK): ShipLayer {
  const layer = shipLayers(w, look).find((l) => l.id === id);
  if (layer === undefined) throw new Error(`no layer ${id}`);
  return layer;
}

const moduleIds = (layer: ShipLayer): string[] => layer.modules.map((m) => m.id);

/** A world that has used everything to the top, with the Alien Laser and the StarBlaster. */
function veteran(w: World): World {
  for (const counter of ['blasterShots', 'beamEnergy', 'ionPulses', 'shieldSeconds', 'thrustSeconds'] as const) recordUse(w, counter, 1e7);
  w.run.components.structuralIntegrity = config().endless.components.structuralIntegrity.steps;
  w.run.arsenal.alienLaser = true;
  w.run.arsenal.energyCapacity = 50;
  w.run.arsenal.blaster = true;
  return w;
}

describe('draw order (Part III, Section 11)', () => {
  it('lists the layers back to front as the owner set them', () => {
    expect(SHIP_LAYER_IDS).toEqual(['engineGlow', 'engine', 'beamWeapon', 'hull', 'projectileWeapon', 'ionCore', 'decal', 'shield']);
    expect(shipLayers(endlessWorld(), LOOK).map((l) => l.id)).toEqual([...SHIP_LAYER_IDS]);
  });
  it('centres weapon artwork on the active physical mounts after progression unlocks', () => {
    const table = MOUNT_TABLES.futuristic;
    const projectile = (ids: string[]) => centeredShipModuleMount({
      id: 'projectileWeapon',
      variation: 1,
      visible: true,
      animation: 'idle',
      tint: null,
      modules: ids.map((id) => ({ id, variation: 1 })),
    }, table);
    const beam = (ids: string[]) => centeredShipModuleMount({
      id: 'beamWeapon',
      variation: 1,
      visible: true,
      animation: 'idle',
      tint: null,
      modules: ids.map((id) => ({ id, variation: 1 })),
    }, table);

    expect(projectile(['noseBlasters'])?.x).toBeCloseTo(0.22);
    expect(projectile(['innerWingBlasters'])?.x).toBeCloseTo(-0.06);
    expect(projectile(['innerWingBlasters', 'thirdNoseBlaster'])?.x).toBeCloseTo(0.07);
    expect(beam(['noseEmitter'])?.x).toBeCloseTo(0.4);
    expect(beam(['wingTipLasers'])?.x).toBeCloseTo(-0.2);
    expect(beam(['width']) ).toBeNull();
  });

});

describe('tier to variation (P-16)', () => {
  it('shows max(1, rank), so ranks 0 and 1 share the base look and rank 10 is the last', () => {
    expect([0, 0.5, 1, 2, 5, 9, 9.99, 10, 12].map(variationFor)).toEqual([1, 1, 1, 2, 5, 9, 9, 10, 10]);
  });

  it('maps each layer to its level or rank', () => {
    const w = endlessWorld();
    w.run.components.structuralIntegrity = 4;
    recordUse(w, 'blasterShots', arsenal.starBlaster.stats.damage.milestone * 0.6);
    recordUse(w, 'beamEnergy', arsenal.noseBeam.stats.damagePerSecond.milestone * 0.3);
    recordUse(w, 'shieldSeconds', arsenal.shieldCapacitor.stats.capacity.milestone * 0.7);
    recordUse(w, 'thrustSeconds', arsenal.rearJets.stats.speed.milestone);
    recordUse(w, 'ionPulses', arsenal.ionPulse.stats.radius.milestone * 2.4);
    const v = Object.fromEntries(shipLayers(w, LOOK).map((l) => [l.id, l.variation]));
    expect(v).toEqual({ engineGlow: 10, engine: 10, beamWeapon: 3, hull: 4, projectileWeapon: 6, ionCore: 8, decal: 1, shield: 7 });
  });

  it('gives every other weapon track its own module with its own variation', () => {
    const w = endlessWorld();
    w.run.arsenal.blaster = true;
    recordUse(w, 'blasterShots', 5000);
    const modules = Object.fromEntries(layerOf(w, 'projectileWeapon').modules.map((m) => [m.id, m.variation]));
    expect(modules).toEqual({ noseBlasters: 2, fireInterval: 5, range: 3, bulletSpeed: 2 });
  });
});

describe('mount modules per milestone', () => {
  it('replaces the nose blaster with inner-wing mounts at rank 3 and adds the third nose mount at rank 10', () => {
    const w = endlessWorld();
    w.run.arsenal.blaster = true;
    const goal = arsenal.starBlaster.stats.damage.milestone;
    expect(moduleIds(layerOf(w, 'projectileWeapon'))).toEqual(['noseBlasters', 'fireInterval', 'range', 'bulletSpeed']);
    recordUse(w, 'blasterShots', goal * 0.3);
    expect(moduleIds(layerOf(w, 'projectileWeapon')).slice(0, 2)).toEqual(['innerWingBlasters', 'fireInterval']);
    recordUse(w, 'blasterShots', goal);
    expect(moduleIds(layerOf(w, 'projectileWeapon')).slice(0, 3)).toEqual(['innerWingBlasters', 'thirdNoseBlaster', 'fireInterval']);
  });

  it('shows the beam only with the Alien Laser, and the wing-tip lasers from damage rank 8', () => {
    const w = endlessWorld();
    w.run.arsenal.energyCapacity = 50;
    expect(layerOf(w, 'beamWeapon').visible).toBe(false);
    w.run.arsenal.alienLaser = true;
    expect(layerOf(w, 'beamWeapon').visible).toBe(true);
    expect(moduleIds(layerOf(w, 'beamWeapon'))).not.toContain('wingTipLasers');
    recordUse(w, 'beamEnergy', arsenal.noseBeam.stats.damagePerSecond.milestone * 0.8);
    expect(moduleIds(layerOf(w, 'beamWeapon')).slice(0, 2)).toEqual(['wingTipLasers', 'width']);
  });

  it('shows the projectile layer only with the StarBlaster and the decal only with a decal colour', () => {
    const w = endlessWorld();
    w.run.arsenal.blaster = false;
    expect(layerOf(w, 'projectileWeapon').visible).toBe(false);
    expect(layerOf(w, 'decal', { hull: '#dcc300', decal: null, futuristicDesign: 'white', ...STANDARD_WEAPONS }).visible).toBe(false);
    expect(layerOf(w, 'decal').visible).toBe(true);
  });

  it('has a mount for every mount module in every style, and the transform follows position and facing', () => {
    for (const style of VISUAL_STYLE_IDS) {
      const table = MOUNT_TABLES[style];
      for (const points of Object.values(table.modules)) expect(points.length).toBeGreaterThan(0);
    }
    const nose = shipToArena({ x: 100, y: 200 }, Math.PI / 2, 40, { x: 0.5, y: 0.25 });
    expect(nose.x).toBeCloseTo(90);
    expect(nose.y).toBeCloseTo(220);
  });
});

describe('tint per layer (Section 11, D-15, P-17)', () => {
  it('tints hull, shield and engine with the hull colour, and weapons and decal with the decal colour', () => {
    const layers = shipLayers(veteran(endlessWorld()), LOOK);
    for (const layer of layers) expect(layer.tint).toBe(LAYER_COLOUR[layer.id] === 'hull' ? LOOK.hull : LOOK.decal);
    expect(Object.entries(LAYER_COLOUR).filter(([, c]) => c === 'hull').map(([id]) => id)).toEqual(['engineGlow', 'engine', 'hull', 'ionCore', 'shield']);
  });

  it('leaves weapon layers untinted without a decal colour in Modern, so they keep their own colour', () => {
    const layers = shipLayers(veteran(endlessWorld()), { hull: '#dcc300', decal: null, futuristicDesign: 'white', ...STANDARD_WEAPONS });
    expect(layers.filter((l) => l.tint === null).map((l) => l.id)).toEqual(['beamWeapon', 'projectileWeapon', 'decal']);
  });

  it('uses the single hull colour for every Retro ship layer', () => {
    const layers = shipLayers(veteran(endlessWorld()), LOOK, 'retro');
    expect(layers.every((layer) => layer.tint === LOOK.hull)).toBe(true);
    expect(layers.find((layer) => layer.id === 'decal')?.visible).toBe(true);
  });

  it('leaves Futuristic layers untinted so the selected PNG design stays fixed', () => {
    const layers = shipLayers(veteran(endlessWorld()), LOOK, 'futuristic');
    expect(layers.every((layer) => layer.tint === null)).toBe(true);
  });
});

describe('run reset and campaign (D-13, spec 20.2)', () => {
  it('starts a new Endless run from the base layers, keeping only badge effects', () => {
    const before = veteran(endlessWorld());
    expect(shipLayers(before, LOOK).every((l) => l.id === 'decal' || l.variation === 10)).toBe(true);
    const fresh = startRun(config(), {
      seed: 2,
      mode: 'endless',
      assist: false,
      startLevel: ENDLESS_START,
      armed: true,
      hangar: { ...EMPTY_HANGAR, badges: [...before.run.mastery.badges] },
    });
    const layers = shipLayers(fresh, LOOK);
    expect(layers.every((l) => l.variation === 1)).toBe(true);
    expect(moduleIds(layerOf(fresh, 'projectileWeapon'))).toEqual(['noseBlasters', 'fireInterval', 'range', 'bulletSpeed']);
    expect(layerOf(fresh, 'beamWeapon').visible).toBe(false);
  });

  it('keeps the campaign on the base layers whatever it has used', () => {
    const w = veteran(newWorld({ startLevel: 70 }));
    const layers = shipLayers(w, LOOK);
    expect(layers.every((l) => l.variation === 1 && l.modules.every((m) => m.variation === 1))).toBe(true);
    expect(moduleIds(layerOf(w, 'projectileWeapon'))).toEqual(['noseBlasters', 'fireInterval', 'range', 'bulletSpeed']);
    expect(layerOf(w, 'beamWeapon').visible).toBe(false);
  });
});

describe('layer sheet (docs/architecture/modular-ship.md)', () => {
  it('lists every mount as the code places it', () => {
    const sheet = readFileSync(join(process.cwd(), 'docs', 'architecture', 'modular-ship.md'), 'utf8');
    const rows = [...sheet.matchAll(/^\| [A-F] +\| `(\w+)` +\| (-?[\d.]+) +\| (±?)(-?[\d.]+) +\|/gmu)];
    type Row = readonly [string, { x: number; y: number; mirror: boolean }];
    const listed = Object.fromEntries(rows.map(([, id, x, mirror, y]): Row => [id ?? '', { x: Number(x), y: Number(y), mirror: mirror === '±' }]));
    const table = MOUNT_TABLES.modern;
    const modules = Object.entries(table.modules).map(([id, points]): Row => {
      const first = points[0];
      if (first === undefined) throw new Error(`no mount for ${id}`);
      return [id, { x: first.x, y: Math.abs(first.y), mirror: points.length === 2 }];
    });
    const engine: Row = ['engine', { ...table.engine, mirror: false }];
    const code = Object.fromEntries([...modules, engine]);
    expect(listed).toEqual(code);
  });
});
