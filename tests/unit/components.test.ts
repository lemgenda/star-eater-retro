/**
 * Collectable ship components (spec 20.3, Stage 4 of the modular ship
 * ship work): values, decimal rarity, eligibility, refusal, pickups and
 * the save format that carries the levels.
 */
import { describe, expect, it } from 'vitest';
import { hangarWireSchema } from '../../shared/progress-contract.ts';
import { collect, spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { spawnItem } from '../../js/modules/collectables/spawn-item.ts';
import { isEligible } from '../../js/modules/collectables/spawn-table.ts';
import { COMPONENT_IDS } from '../../js/modules/config/endless-schema.ts';
import { buildConfig, bundledRawConfig, ConfigError } from '../../js/modules/config/game-config.ts';
import { rarityTiming } from '../../shared/rarity.ts';
import {
  coastDrag,
  componentValue,
  isMaxed,
  levelFor,
  upgradeRarity,
  valueAt,
} from '../../js/modules/endless/components.ts';
import { enterEndless } from '../../js/modules/progression/level-flow.ts';
import { captureRun, restoreRun, snapshotFormatSchema, SNAPSHOT_FORMAT, type RunSnapshot } from '../../js/modules/saves/run-snapshot.ts';
import type { CollectableKind } from '../../js/modules/config/schemas.ts';
import type { GameEvents } from '../../js/modules/world/events.ts';
import type { World } from '../../js/modules/world/types.ts';
import { EMPTY_HANGAR } from '../../js/modules/mastery/mastery-tracker.ts';
import { config, newWorld } from '../helpers/world.ts';

const cfg = config();
const parts = cfg.endless.components;
const endlessWorld = (): World => newWorld({ mode: 'endless' });

function pick(w: World, kind: CollectableKind): void {
  collect(w, spawnCollectable(w, kind, { x: 100, y: 100 }));
}

function eventsOf<K extends keyof GameEvents>(w: World, name: K): GameEvents[K][] {
  const seen: GameEvents[K][] = [];
  w.events.on(name, (e) => seen.push(e));
  return seen;
}

describe('component values (spec 20.3, P-06 and P-08)', () => {
  it('steps the capacities by rounding half up and reaches each maximum exactly', () => {
    const mag = parts.ammoMagazine;
    expect([1, 2, 3].map((k) => valueAt(mag, k))).toEqual([98, 145, 193]);
    expect(valueAt(mag, mag.steps)).toBe(1000);
    const cell = parts.energyCell;
    expect([1, 2, 3].map((k) => valueAt(cell, k))).toEqual([100, 149, 199]);
    expect(valueAt(cell, cell.steps)).toBe(5000);
    expect(valueAt(parts.structuralIntegrity, 1)).toBe(190);
    expect(valueAt(parts.structuralIntegrity, 10)).toBe(1000);
  });

  it('maps older values to the highest level they reach, never above', () => {
    expect(levelFor(parts.ammoMagazine, 20)).toBe(0);
    expect(levelFor(parts.ammoMagazine, 145)).toBe(2);
    expect(levelFor(parts.ammoMagazine, 300)).toBe(5);
    expect(levelFor(parts.structuralIntegrity, 500)).toBe(4);
    expect(levelFor(parts.energyCell, 9999)).toBe(parts.energyCell.steps);
  });

  it('halves the coasting drift at full Maneuvering Thrusters, in Endless only (P-05)', () => {
    const w = endlessWorld();
    const drag = cfg.rules.physics.drag;
    expect(coastDrag(w, drag)).toBe(drag);
    w.run.components.maneuveringThrusters = parts.maneuveringThrusters.steps;
    expect(coastDrag(w, drag)).toBeCloseTo(drag * 2, 10);
    const campaign = newWorld();
    campaign.run.components.maneuveringThrusters = parts.maneuveringThrusters.steps;
    expect(coastDrag(campaign, drag)).toBe(drag);
  });

  it('refuses data whose component ranges disagree with the pools they size', () => {
    const raw = structuredClone(bundledRawConfig());
    (raw.endless as { components: { ammoMagazine: { max: number } } }).components.ammoMagazine.max = 900;
    expect(() => buildConfig(raw)).toThrow(ConfigError);
  });
});

describe('decimal rarity (spec 20.3, P-10)', () => {
  it('keeps rarities 1 to 8 on the rarity table', () => {
    for (const [key, row] of Object.entries(cfg.rules.collectables.rarities)) {
      expect(rarityTiming(cfg.rules.collectables, Number(key))).toEqual(row);
    }
  });

  it('interpolates in log space up to 8 and follows the fit above it', () => {
    const at = (r: number) => rarityTiming(cfg.rules.collectables, r);
    expect(at(7.5).cooldown).toBeCloseTo(396.9, 1);
    expect(at(7.5).recovery).toBeCloseTo(1.43, 2);
    expect(at(9).cooldown).toBeCloseTo(553.7, 1);
    expect(at(9).recovery).toBeCloseTo(0.98, 2);
    expect(at(12).cooldown).toBeCloseTo(918.6, 1);
    expect(at(15).cooldown).toBeCloseTo(1360.5, 1);
    expect(at(15).recovery).toBeCloseTo(0.4, 2);
  });

  it('rises linearly per upgrade, keeping decimals, from the minimum to the maximum', () => {
    const si = parts.structuralIntegrity;
    expect(upgradeRarity(si, 1)).toBe(4);
    expect(upgradeRarity(si, 2)).toBeCloseTo(4 + 8 / 9, 10);
    expect(upgradeRarity(si, si.steps)).toBe(12);
  });

  it('gives a component pickup the rarity of its next upgrade', () => {
    const w = endlessWorld();
    expect(spawnItem(w, 'structuralElement')?.rarity).toBe(4);
    w.run.components.structuralIntegrity = 9;
    expect(spawnItem(w, 'structuralElement')?.rarity).toBe(12);
  });
});

describe('component pickups', () => {
  it('raise their component one level and announce it', () => {
    const w = endlessWorld();
    const raised = eventsOf(w, 'component:raised');
    for (const kind of ['armourPlate', 'shieldGenerator', 'engineParts'] as const) pick(w, kind);
    w.events.flush();
    expect(w.run.components).toMatchObject({ armourPlating: 1, shieldGenerators: 1, maneuveringThrusters: 1 });
    expect(raised.map((e) => e.id)).toEqual(['armourPlating', 'shieldGenerators', 'maneuveringThrusters']);
  });

  it('grow the hull with the new plating fitted, and capacities without refilling', () => {
    const w = endlessWorld();
    const pool = w.player.health;
    if (pool === null) throw new Error('no health pool');
    pool.hull = 40;
    pick(w, 'structuralElement');
    expect(pool).toMatchObject({ hullMax: 190, hull: 130 });
    const a = w.run.arsenal;
    a.bullets = 10;
    a.energy = 5;
    pick(w, 'ammoStorage');
    pick(w, 'batteryBank');
    expect(a).toMatchObject({ capacity: 98, bullets: 10, energyCapacity: 100, energy: 5 });
  });

  it('keep the campaign Ammo Storage at its fixed step (P-19), and count it for Survival', () => {
    const w = newWorld({ startLevel: 40 });
    w.run.arsenal.capacity = cfg.arsenal.starBlaster.magazine.unlockCapacity;
    pick(w, 'ammoStorage');
    expect(w.run.arsenal.capacity).toBe(40);
    expect(w.run.components.ammoMagazine).toBe(1);
  });

  it('stop spawning at the maximum, and a pickup already on the field is refused with no effect', () => {
    const w = endlessWorld();
    w.run.spawnTable.clocks.engineParts = { sinceSpawn: 1e6, misses: 0 };
    expect(isEligible(w, 'engineParts')).toBe(true);
    w.run.components.maneuveringThrusters = parts.maneuveringThrusters.steps;
    expect(isMaxed(w, 'maneuveringThrusters')).toBe(true);
    expect(isEligible(w, 'engineParts')).toBe(false);
    const refused = eventsOf(w, 'collectable:refused');
    const collected = eventsOf(w, 'collectable:collected');
    const item = spawnCollectable(w, 'engineParts', { x: 100, y: 100 });
    collect(w, item);
    w.events.flush();
    expect(item.dead).toBe(true);
    expect(refused).toHaveLength(1);
    expect(collected).toHaveLength(0);
    expect(w.run.components.maneuveringThrusters).toBe(parts.maneuveringThrusters.steps);
  });

  it('restore 50 shield with Star Energy, never past the maximum (P-09)', () => {
    const w = endlessWorld();
    const pool = w.player.health;
    if (pool === null) throw new Error('no health pool');
    pool.shieldMax = 100;
    pool.shield = 20;
    pick(w, 'starEnergy');
    expect(pool.shield).toBe(70);
    pick(w, 'starEnergy');
    expect(pool.shield).toBe(pool.shieldMax);
  });

  it('keep Hull Plate and Shield Upgrade out of the Endless table, and the Alien Laser in it at rarity 8 (P-15)', () => {
    const kinds = cfg.spawnTables.endless.kinds;
    expect(kinds).not.toContain('hullPlate');
    expect(kinds).not.toContain('shieldUpgrade');
    expect(cfg.spawnTables.endless.items.alienLaser?.rarity).toBe(8);
    for (const id of COMPONENT_IDS) expect(kinds).toContain(parts[id].collectable);
  });
});

describe('run start and saves', () => {
  it('starts a new Endless run at the base values', () => {
    const w = endlessWorld();
    expect(w.run.components).toEqual(Object.fromEntries(COMPONENT_IDS.map((id) => [id, 0])));
    expect(w.run.arsenal.capacity).toBe(parts.ammoMagazine.base);
    expect(w.player.health?.hullMax).toBe(parts.structuralIntegrity.base);
  });

  it('enters Endless from the campaign with the levels the hangar reached', () => {
    const w = newWorld({ startLevel: 75 });
    enterEndless(w);
    expect(componentValue(w, 'ammoMagazine')).toBe(parts.ammoMagazine.base);
    expect(w.run.arsenal).toMatchObject({ capacity: 50, bullets: 50 });
  });

  it('writes format 2 with the component levels and restores them', () => {
    const w = endlessWorld();
    pick(w, 'structuralElement');
    pick(w, 'shieldGenerator');
    const snap = captureRun(w);
    expect(SNAPSHOT_FORMAT).toBe(2);
    expect(snap.components).toMatchObject({ structuralIntegrity: 1, shieldGenerators: 1 });
    const back = restoreRun(cfg, snap, { seed: 9, options: w.options, hangar: EMPTY_HANGAR });
    expect(back.run.components).toEqual(w.run.components);
    expect(back.player.health?.hullMax).toBe(190);
  });

  it('migrates a format 1 snapshot: levels from its capacities, values kept exactly', () => {
    const w = endlessWorld();
    w.run.arsenal.capacity = 300;
    w.run.arsenal.energyCapacity = 400;
    const pool = w.player.health;
    if (pool === null) throw new Error('no health pool');
    pool.hullMax = 280;
    const formatOne: RunSnapshot = { ...captureRun(w) };
    delete formatOne.components;
    expect(snapshotFormatSchema.safeParse(1).success).toBe(true);
    const back = restoreRun(cfg, formatOne, { seed: 9, options: w.options, hangar: EMPTY_HANGAR });
    expect(back.run.components).toMatchObject({ ammoMagazine: 5, energyCell: 7, structuralIntegrity: 2, armourPlating: 0 });
    expect(back.run.arsenal).toMatchObject({ capacity: 300, energyCapacity: 400 });
    expect(back.player.health?.hullMax).toBe(280);
  });
});

describe('cloud progress wire format', () => {
  it('accepts a fully upgraded ship and the largest magazine and cell', () => {
    const e = cfg.endless;
    const parsed = hangarWireSchema.safeParse({
      counters: {},
      badges: [],
      magazineCapacity: cfg.arsenal.starBlaster.magazine.maxCapacity,
      energyCapacity: cfg.arsenal.noseBeam.energy.maxCapacity,
      ship: { shieldMax: e.shield.max, shieldRegen: e.shield.maxRegen, hullMax: e.hull.max },
    });
    expect(parsed.success).toBe(true);
  });
});
