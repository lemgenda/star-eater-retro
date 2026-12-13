import { describe, expect, it } from 'vitest';
import { GameSession } from '../../js/modules/app/game-session.ts';
import type { PerkId } from '../../js/modules/config/endless-schema.ts';
import { spawnItem } from '../../js/modules/collectables/spawn-item.ts';
import { regenPool } from '../../js/modules/combat/health-pool.ts';
import { createEnemy } from '../../js/modules/enemies/enemy-factory.ts';
import { onEndlessKill } from '../../js/modules/endless/endless-kills.ts';
import { choosePerk, offerPerks, perkBonus } from '../../js/modules/endless/perks.ts';
import { survivalSystem } from '../../js/modules/endless/survival.ts';
import { HoldToggle } from '../../js/modules/input/hold-toggle.ts';
import { OfflineLeaderboard } from '../../js/modules/leaderboard/http-leaderboard.ts';
import { LeaderboardService } from '../../js/modules/leaderboard/leaderboard-service.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { advanceLevel } from '../../js/modules/progression/level-flow.ts';
import { campaignEnd, isMiniBossLevel } from '../../js/modules/progression/level-planner.ts';
import { collisionSystem } from '../../js/modules/combat/collision-system.ts';
import { spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { runReactor } from '../../js/modules/weapons/energy-cell.ts';
import { NO_INPUT, type World } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const cfg = config();
const ENDLESS_START = campaignEnd(cfg) + 1;
const firstMiniBoss = (): number => {
  for (let level = ENDLESS_START; level < ENDLESS_START + 100; level++) if (isMiniBossLevel(cfg, level)) return level;
  throw new Error('no mini-boss level');
};

function endlessWorld(): World {
  const w = newWorld({ mode: 'endless', startLevel: ENDLESS_START });
  w.flow.phase = 'active';
  w.enemies = [];
  w.collectables = [];
  return w;
}

describe('run perks (design Section 8)', () => {
  it('offers distinct perks after a mini-boss sector, and only then', () => {
    const w = endlessWorld();
    w.run.level = firstMiniBoss() - 1;
    advanceLevel(w);
    expect(w.run.perkOffer).toBeNull();
    advanceLevel(w);
    const offer = w.run.perkOffer ?? [];
    expect(offer).toHaveLength(cfg.endless.perks.choices);
    expect(new Set(offer).size).toBe(offer.length);
  });

  it('takes only an offered perk, and perks stack', () => {
    const w = endlessWorld();
    w.run.perkOffer = ['magnet', 'plating', 'salvager'];
    expect(choosePerk(w, 'capacitor')).toBe(false);
    expect(choosePerk(w, 'magnet')).toBe(true);
    expect(w.run.perkOffer).toBeNull();
    expect(choosePerk(w, 'magnet')).toBe(false);
    w.run.perkOffer = ['magnet'];
    choosePerk(w, 'magnet');
    expect(perkBonus(w, 'magnet')).toBeCloseTo(1);
  });

  it('draws the offer from the seeded generator, so runs replay', () => {
    const a = endlessWorld();
    const b = endlessWorld();
    offerPerks(a, 'miniBoss');
    offerPerks(b, 'miniBoss');
    expect(a.run.perkOffer).toEqual(b.run.perkOffer);
  });

  it('Salvager raises scrap chances', () => {
    const w = endlessWorld();
    w.run.perks.salvager = 2;
    w.run.arsenal.bullets = 0;
    const def = w.config.enemiesByIndex[0];
    if (def === undefined) throw new Error('no enemies');
    const enemy = createEnemy(w, def, { x: 100, y: 100 }, w.run.plan.scaling, false);
    for (let i = 0; i < 5; i++) onEndlessKill(w, enemy);
    expect(w.run.arsenal.bullets).toBe(5);
  });

  it('Capacitor speeds up the reactor', () => {
    const w = endlessWorld();
    w.run.arsenal.energy = 0;
    w.run.perks.capacitor = 1;
    runReactor(w, 1);
    expect(w.run.arsenal.energy).toBeCloseTo(cfg.arsenal.noseBeam.energy.reactorRegen * 1.5);
  });

  it('Plating speeds up shield regeneration', () => {
    const w = endlessWorld();
    const pool = w.player.health;
    if (pool === null) throw new Error('no pool');
    pool.shield = 0;
    w.powers.shield.status = 'cooldown';
    w.run.perks.plating = 1;
    survivalSystem.update(w, 1);
    const plain = { ...pool, shield: 0 };
    regenPool(plain, 1, true);
    expect(pool.shield).toBeCloseTo(plain.shield * 1.25);
  });

  it('Magnet widens the pickup reach', () => {
    const w = endlessWorld();
    const reach = cfg.rules.player.pickupRadius;
    const radius = cfg.rules.collectables.kinds.greenStar.radius;
    const place = (): void => {
      spawnCollectable(w, 'greenStar', { x: w.player.pos.x + (reach + radius) * 1.3, y: w.player.pos.y });
      for (const c of w.collectables) c.fadeIn = 0;
    };
    place();
    collisionSystem.update(w, 0);
    expect(w.collectables.filter((c) => !c.dead)).toHaveLength(1);
    w.run.perks.magnet = 1;
    collisionSystem.update(w, 0);
    expect(w.collectables.filter((c) => !c.dead)).toHaveLength(0);
  });

  it('Quartermaster makes consumables one rarity step commoner, not upgrades', () => {
    const w = endlessWorld();
    const before = spawnItem(w, 'bulletPack');
    const upgrade = spawnItem(w, 'structuralElement');
    w.run.perks.quartermaster = 1;
    const after = spawnItem(w, 'bulletPack');
    expect(after?.rarity).toBe((before?.rarity ?? 0) - 1);
    expect(after?.cooldown).toBe(cfg.rules.collectables.rarities['4'].cooldown);
    expect(spawnItem(w, 'structuralElement')).toEqual(upgrade);
  });

  it('never applies in the campaign', () => {
    const w = newWorld({ startLevel: 20 });
    w.run.perks.quartermaster = 1;
    expect(spawnItem(w, 'blueStar')).toEqual(cfg.spawnTables.campaign.items.blueStar);
  });
});

describe('perk choice in the session', () => {
  it('holds play while choosing and resumes with the perk', async () => {
    const storage = new VersionedStorage(new MemoryStore());
    const offers: PerkId[][] = [];
    const s = new GameSession(cfg, new LeaderboardService(new OfflineLeaderboard(), storage), storage, {
      attach: () => () => undefined,
      gameOver: () => undefined,
      victory: () => undefined,
      perkOffer: (_w, choices) => offers.push([...choices]),
    });
    await s.start({ mode: 'endless', assist: false, name: 'Ace', options: { disableInversion: false } });
    const w = s.world;
    if (w === null) throw new Error('no world');
    w.run.level = firstMiniBoss();
    advanceLevel(w);
    s.step(NO_INPUT, 1 / 60);
    expect(s.state).toBe('choosing');
    const t = w.time;
    s.step(NO_INPUT, 1 / 60);
    expect(w.time).toBe(t);
    const pick = offers[0]?.[0];
    if (pick === undefined) throw new Error('no offer');
    s.choosePerk(pick);
    expect(s.state).toBe('playing');
    expect(Object.values(w.run.perks)).toEqual([1]);
  });
});

describe('hold-to-fire toggle (design Section 11)', () => {
  it('passes the held state through when off', () => {
    const h = new HoldToggle();
    expect(h.update(true, false)).toBe(true);
    expect(h.update(false, false)).toBe(false);
  });

  it('starts on a press and stops on the next press when on', () => {
    const h = new HoldToggle();
    expect(h.update(true, true)).toBe(true);
    expect(h.update(false, true)).toBe(true);
    expect(h.update(true, true)).toBe(false);
    expect(h.update(false, true)).toBe(false);
  });
});
