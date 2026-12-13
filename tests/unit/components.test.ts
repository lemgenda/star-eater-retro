/**
 * Endless components (spec 20.3, prompt pack Stage 4): decimal rarity,
 * upgrade rarities, increments and caps, eligibility, refusal, the run
 * reset and the snapshot round trip.
 */
import { describe, expect, it } from 'vitest';
import { hangarWireSchema, emptyProgress } from '../../shared/progress-contract.ts';
import { collect, spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { spawnItem } from '../../js/modules/collectables/spawn-item.ts';
import { isEligible } from '../../js/modules/collectables/spawn-table.ts';
import { COMPONENT_IDS, type ComponentId } from '../../js/modules/config/endless-schema.ts';
import { rarityItem, rarityTiming, upgradeRarity } from '../../js/modules/config/spawn-tables.ts';
import {
  baseComponents,
  canRaise,
  componentValue,
  isRefused,
  levelReaching,
  nextRarity,
  raiseComponent,
  valueOf,
} from '../../js/modules/endless/components.ts';
import { playerSystem } from '../../js/modules/player/player-system.ts';
import { captureRun, restoreRun, runSnapshotSchema } from '../../js/modules/saves/run-snapshot.ts';
import type { World } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const cfg = config();
const parts = cfg.endless.components;
const rules = cfg.rules.collectables;
const NO_HANGAR = { counters: emptyProgress().hangar.counters, badges: [], magazineCapacity: 0, energyCapacity: 0, ship: emptyProgress().hangar.ship };

const endless = (): World => newWorld({ mode: 'endless' });

function fill(w: World, id: ComponentId): void {
  while (canRaise(w, id) || (parts[id].requires !== undefined && w.run.components[id] < parts[id].levels)) {
    const need = parts[id].requires;
    if (need !== undefined && w.run.components[need.component] < need.level) w.run.components[need.component] = need.level;
    raiseComponent(w, id);
  }
}

describe('decimal rarity (spec 20.3, P-07, P-08)', () => {
  it('reads whole rarities 1 to 8 from the table unchanged', () => {
    for (const [key, entry] of Object.entries(rules.rarities)) {
      expect(rarityTiming(rules, Number(key))).toEqual(entry);
    }
  });

  it('is linear between two table entries', () => {
    const half = rarityTiming(rules, 2.5);
    expect(half.cooldown).toBeCloseTo((rules.rarities['2'].cooldown + rules.rarities['3'].cooldown) / 2);
    expect(half.recovery).toBeCloseTo((rules.rarities['2'].recovery + rules.rarities['3'].recovery) / 2);
  });

  it('adds 100 s of cooldown and multiplies recovery by 0.8 per step above 8', () => {
    expect(rarityTiming(rules, 9)).toEqual({ cooldown: 550, recovery: 1.2 * 0.8 });
    const top = rarityTiming(rules, 15);
    expect(top.cooldown).toBe(1150);
    expect(top.recovery).toBeCloseTo(1.2 * 0.8 ** 7);
    expect(rarityTiming(rules, 0.5)).toEqual(rules.rarities['1']);
  });

  it('lets the Quartermaster step a decimal rarity, never below 1', () => {
    expect(rarityItem(rules, Math.max(1, 2.5 - 1), 1).cooldown).toBeCloseTo(rarityTiming(rules, 1.5).cooldown);
    expect(rarityItem(rules, Math.max(1, 1.4 - 1), 1)).toMatchObject({ rarity: 1, ...rules.rarities['1'] });
  });
});

describe('upgrade rarity', () => {
  it.each(COMPONENT_IDS)('%s runs from its minimum at the first upgrade to its maximum at the last', (id) => {
    const part = parts[id];
    expect(upgradeRarity(part.rarity, 1, part.levels)).toBe(part.rarity.min);
    expect(upgradeRarity(part.rarity, part.levels, part.levels)).toBeCloseTo(part.rarity.max);
  });

  it('is the minimum when a component has one level, and clamps k', () => {
    expect(upgradeRarity({ min: 8, max: 8 }, 1, 1)).toBe(8);
    expect(upgradeRarity({ min: 4, max: 12 }, 0, 10)).toBe(4);
    expect(upgradeRarity({ min: 4, max: 12 }, 99, 10)).toBe(12);
    expect(upgradeRarity({ min: 3, max: 12 }, 11, 20)).toBeCloseTo(3 + (10 / 19) * 9);
  });

  it('spawns a component at the rarity of its next upgrade', () => {
    const w = endless();
    expect(spawnItem(w, 'structuralElements')?.rarity).toBe(4);
    w.run.components.structuralIntegrity = 5;
    expect(nextRarity(w, 'structuralIntegrity')).toBeCloseTo(4 + (5 / 9) * 8);
    expect(spawnItem(w, 'structuralElements')?.cooldown).toBeCloseTo(rarityTiming(rules, 4 + (5 / 9) * 8).cooldown);
  });
});

describe('component values and caps', () => {
  const tops: Record<ComponentId, number> = {
    structuralIntegrity: 1000,
    armourPlating: 50,
    shieldGenerators: 10,
    maneuveringThrusters: 2,
    ammoMagazine: 1000,
    energyCell: 5000,
    alienLaser: 1,
  };

  it.each(COMPONENT_IDS)('%s reaches its top value and stops there', (id) => {
    const w = endless();
    fill(w, id);
    expect(w.run.components[id]).toBe(parts[id].levels);
    expect(valueOf(w, id)).toBeCloseTo(tops[id]);
    expect(raiseComponent(w, id)).toBe(false);
    expect(componentValue(parts, id, 999)).toBeCloseTo(tops[id]);
  });

  it('sizes the hull, magazine and cell from their components without a refill', () => {
    const w = endless();
    const pool = w.player.health;
    if (pool === null) throw new Error('no pool');
    pool.hull = 60;
    w.run.arsenal.bullets = 10;
    raiseComponent(w, 'structuralIntegrity');
    raiseComponent(w, 'ammoMagazine');
    raiseComponent(w, 'energyCell');
    expect(pool).toMatchObject({ hull: 60, hullMax: 190 });
    expect(w.run.arsenal).toMatchObject({ bullets: 10, capacity: 98, energyCapacity: 100 });
  });

  it('rounds a hangar value up to the level that reaches it', () => {
    expect(levelReaching(parts, 'ammoMagazine', 0)).toBe(0);
    expect(levelReaching(parts, 'ammoMagazine', 50)).toBe(0);
    expect(levelReaching(parts, 'ammoMagazine', 97.5)).toBe(1);
    expect(levelReaching(parts, 'ammoMagazine', 98)).toBe(2);
    expect(levelReaching(parts, 'structuralIntegrity', 99_999)).toBe(10);
  });
});

describe('eligibility and refusal', () => {
  it('takes a full component out of the spawn table', () => {
    const w = endless();
    w.run.level = 200;
    expect(isEligible(w, 'engineParts')).toBe(true);
    fill(w, 'maneuveringThrusters');
    expect(isEligible(w, 'engineParts')).toBe(false);
  });

  it('holds the Alien Laser back until Structural Integrity level 5', () => {
    const w = endless();
    w.run.level = 200;
    expect(isEligible(w, 'alienLaser')).toBe(false);
    w.run.components.structuralIntegrity = 5;
    expect(isEligible(w, 'alienLaser')).toBe(true);
  });

  it('refuses a part that arrives after its component filled, with an event and no effect', () => {
    const w = endless();
    const item = spawnCollectable(w, 'armourPlate', { x: 100, y: 100 });
    fill(w, 'armourPlating');
    const refused: string[] = [];
    w.events.on('pickup:refused', (e) => refused.push(e.id));
    const score = w.run.score;
    expect(isRefused(w, 'armourPlate')).toBe(true);
    collect(w, item);
    w.events.flush();
    expect(refused).toEqual(['armourPlating']);
    expect(item.dead).toBe(true);
    expect(w.run.score).toBe(score);
    expect(w.run.components.armourPlating).toBe(parts.armourPlating.levels);
  });

  it('never refuses or raises in the campaign', () => {
    const w = newWorld({ startLevel: 20 });
    expect(isRefused(w, 'ammoStorage')).toBe(false);
    collect(w, spawnCollectable(w, 'engineParts', { x: 100, y: 100 }));
    expect(w.run.components).toEqual(baseComponents());
  });
});

describe('Maneuvering Thrusters', () => {
  function coast(level: number): number {
    const w = endless();
    w.run.components.maneuveringThrusters = level;
    w.player.vel.x = 200;
    w.player.vel.y = 0;
    for (let i = 0; i < 30; i++) playerSystem.update(w, 1 / 60);
    return Math.hypot(w.player.vel.x, w.player.vel.y);
  }

  it('cuts the drift once the thrust stops', () => {
    expect(coast(10)).toBeLessThan(coast(0));
  });
});

describe('run reset, pause and continue', () => {
  it('starts every new run at the base levels', () => {
    expect(endless().run.components).toEqual(baseComponents());
  });

  it('keeps the levels through a snapshot', () => {
    const w = endless();
    raiseComponent(w, 'shieldGenerators');
    raiseComponent(w, 'energyCell');
    const snap = runSnapshotSchema.parse(JSON.parse(JSON.stringify(captureRun(w))));
    const restored = restoreRun(cfg, snap, { seed: 3, options: { disableInversion: false }, hangar: NO_HANGAR });
    expect(restored.run.components).toMatchObject({ shieldGenerators: 1, energyCell: 1 });
    expect(restored.run.arsenal.energyCapacity).toBe(100);
  });

  it('derives levels from an older save without components', () => {
    const w = endless();
    const current = captureRun(w);
    const old: Partial<typeof current> = { ...current, arsenal: { ...current.arsenal, capacity: 300 } };
    old.player = { ...current.player, health: { ...(current.player.health ?? { shield: 0, shieldMax: 0, shieldRegen: 0, hull: 0 }), hullMax: 500 } };
    delete old.components;
    const snap = runSnapshotSchema.parse(old);
    const restored = restoreRun(cfg, snap, { seed: 3, options: { disableInversion: false }, hangar: NO_HANGAR });
    expect(restored.run.components).toMatchObject({ structuralIntegrity: 5, ammoMagazine: 6 });
    expect(restored.player.health?.hullMax).toBe(550);
  });
});

describe('hangar wire schema (regression)', () => {
  it("accepts absolute ship sizes up to the pools' maximums", () => {
    const hangar = { ...emptyProgress().hangar, ship: { shieldMax: 500, shieldRegen: 20, hullMax: 500 } };
    expect(hangarWireSchema.safeParse(hangar).success).toBe(true);
    expect(hangarWireSchema.safeParse({ ...hangar, ship: { ...hangar.ship, hullMax: 1001 } }).success).toBe(false);
  });
});
