import { describe, expect, it } from 'vitest';
import { bossDef } from '../../js/modules/config/game-config.ts';
import { createBoss } from '../../js/modules/bosses/boss-system.ts';
import { spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { collect } from '../../js/modules/collectables/collectable-effects.ts';
import { isEligible } from '../../js/modules/collectables/spawn-table.ts';
import { spawnProjectile } from '../../js/modules/combat/spawn.ts';
import { spawnEnemyOfType } from '../../js/modules/enemies/director.ts';
import { defaultSettings, loadSettings } from '../../js/modules/persistence/settings.ts';
import { STORAGE_KEYS } from '../../js/modules/persistence/storage-keys.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { grantReward } from '../../js/modules/powerups/powerup-system.ts';
import { enterEndless } from '../../js/modules/progression/level-flow.ts';
import { startRun } from '../../js/modules/simulation/simulation.ts';
import { unlockChance, updateBlasterUnlock } from '../../js/modules/weapons/blaster-unlock.ts';
import { equipBlaster } from '../../js/modules/weapons/magazine.ts';
import { starBlasterSystem } from '../../js/modules/weapons/star-blaster.ts';
import { NO_INPUT, type World } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const STEP = 1 / 120;

function armed(level = 65): World {
  const w = newWorld({ startLevel: level });
  w.flow.phase = 'active';
  w.enemies.length = 0;
  w.director.queue.length = 0;
  grantReward(w, 'ammoStorage');
  equipBlaster(w);
  return w;
}

function hold(w: World, seconds: number, fire = true): void {
  w.input = { ...NO_INPUT, fireHeld: fire };
  for (let t = 0; t < seconds; t += STEP) starBlasterSystem.update(w, STEP);
}

const ahead = (w: World, dist: number) => ({ x: w.player.pos.x, y: w.player.pos.y - dist });

describe('StarBlaster unlock (design 3.2)', () => {
  it('rises linearly from 10 percent on level 61 to certain on level 74', () => {
    const w = newWorld();
    expect(unlockChance(w, 60)).toBe(0);
    expect(unlockChance(w, 61)).toBeCloseTo(0.1, 10);
    expect(unlockChance(w, 67)).toBeCloseTo(0.1 + (0.9 * 6) / 13, 10);
    expect(unlockChance(w, 74)).toBeCloseTo(1, 10);
    expect(unlockChance(w, 75)).toBe(0);
  });

  it('rolls once per level and places the pickup within its window', () => {
    const w = newWorld({ startLevel: 74 });
    let spawned = 0;
    for (let t = 0; t < 30; t += STEP) updateBlasterUnlock(w, STEP, () => (spawned += 1));
    expect(spawned).toBe(1);
    expect(w.run.arsenal.unlockRolled).toBe(74);
  });

  it('rolls again on the next level after a missed pickup, never once the gun is held', () => {
    const w = newWorld({ startLevel: 73 });
    w.run.arsenal.unlockRolled = 73;
    w.run.level = 74;
    let spawned = 0;
    for (let t = 0; t < 30; t += STEP) updateBlasterUnlock(w, STEP, () => (spawned += 1));
    expect(spawned).toBe(1);
    w.run.level = 72;
    w.run.arsenal.blaster = true;
    for (let t = 0; t < 30; t += STEP) updateBlasterUnlock(w, STEP, () => (spawned += 1));
    expect(spawned).toBe(1);
  });

  it('never rolls outside normal campaign levels', () => {
    const endless = newWorld({ mode: 'endless' });
    endless.run.arsenal.blaster = false;
    let spawned = 0;
    for (let t = 0; t < 30; t += STEP) updateBlasterUnlock(endless, STEP, () => (spawned += 1));
    expect(spawned).toBe(0);
  });
});

describe('magazine and pickups', () => {
  it('gets an empty magazine of 20 from the Biohazard Titan', () => {
    const w = newWorld({ startLevel: 60 });
    expect(w.run.arsenal.capacity).toBe(0);
    grantReward(w, 'ammoStorage');
    expect(w.run.arsenal).toMatchObject({ capacity: 20, bullets: 0, blaster: false });
    expect(bossDef(w.config, 'biohazardTitan').bonusReward).toBe('ammoStorage');
  });

  it('arms the gun with a full magazine and caps Bullets and Ammo Storage', () => {
    const w = newWorld({ startLevel: 62 });
    grantReward(w, 'ammoStorage');
    collect(w, spawnCollectable(w, 'starBlaster', ahead(w, 0)));
    expect(w.run.arsenal).toMatchObject({ blaster: true, bullets: 20, capacity: 20 });
    collect(w, spawnCollectable(w, 'bullet', ahead(w, 0)));
    expect(w.run.arsenal.bullets).toBe(20);
    collect(w, spawnCollectable(w, 'ammoStorage', ahead(w, 0)));
    collect(w, spawnCollectable(w, 'bullet', ahead(w, 0)));
    expect(w.run.arsenal).toMatchObject({ bullets: 21, capacity: 40 });
    w.run.arsenal.capacity = 1000;
    collect(w, spawnCollectable(w, 'ammoStorage', ahead(w, 0)));
    expect(w.run.arsenal.capacity).toBe(1000);
  });

  it('spawns Bullets and Ammo Storage only when they can help', () => {
    const w = newWorld({ startLevel: 61 });
    expect(isEligible(w, 'bullet')).toBe(false);
    expect(isEligible(w, 'ammoStorage')).toBe(false);
    grantReward(w, 'ammoStorage');
    expect(isEligible(w, 'bullet')).toBe(true);
    expect(isEligible(w, 'ammoStorage')).toBe(true);
    w.run.arsenal.bullets = 20;
    w.run.arsenal.capacity = 1000;
    w.run.arsenal.bullets = 1000;
    expect(isEligible(w, 'bullet')).toBe(false);
    expect(isEligible(w, 'ammoStorage')).toBe(false);
  });
});

describe('firing (design 4.1, campaign base stats)', () => {
  it('fires one bullet per second while held, and not when released or empty', () => {
    const w = armed();
    hold(w, 2.5);
    expect(w.run.arsenal.shotsFired).toBe(3);
    expect(w.run.arsenal.bullets).toBe(17);
    hold(w, 2, false);
    expect(w.run.arsenal.shotsFired).toBe(3);
    w.run.arsenal.bullets = 0;
    hold(w, 2);
    expect(w.run.arsenal.shotsFired).toBe(3);
  });

  it('does not fire outside active play', () => {
    const w = armed();
    w.flow.phase = 'intro';
    hold(w, 2);
    expect(w.run.arsenal.shotsFired).toBe(0);
  });

  it('expires a shot at its range of 200 px', () => {
    const w = armed();
    hold(w, STEP * 2);
    expect(w.playerShots).toHaveLength(1);
    hold(w, 0.45, false);
    expect(w.playerShots[0]?.dead).toBe(false);
    hold(w, 0.1, false);
    expect(w.playerShots[0]?.dead).toBe(true);
  });

  it('kills a 10 HP enemy ahead with one shot', () => {
    const w = armed();
    const enemy = spawnEnemyOfType(w, 'rammer.teal', false);
    enemy.spawning = 0;
    enemy.pos = ahead(w, 120);
    hold(w, 0.4);
    expect(enemy.dead).toBe(true);
    expect(w.run.arsenal.shotsFired).toBe(1);
  });

  it('destroys an enemy projectile but leaves a boss unharmed', () => {
    const w = armed();
    const proj = spawnProjectile(w, { kind: 'burst', pos: ahead(w, 100), angle: Math.PI / 2, speed: 0, fromBoss: false });
    hold(w, 0.4);
    expect(proj?.dead).toBe(true);
    const boss = createBoss(w, bossDef(w.config, 'cosmicHorror'), false, 0, 1);
    boss.pos = ahead(w, 150);
    boss.move.fade = 0;
    const before = boss.hp;
    let deflected = 0;
    w.events.on('shot:deflected', () => (deflected += 1));
    hold(w, 1.2);
    w.events.flush();
    expect(boss.hp).toBe(before);
    expect(deflected).toBeGreaterThan(0);
  });
});

describe('run starts', () => {
  it('starts Endless armed with a full magazine, and arms a campaign that enters Endless', () => {
    const endless = newWorld({ mode: 'endless' });
    // An Endless run starts at the Ammo Magazine component's base (spec 20.3).
    const base = endless.config.endless.components.ammoMagazine.base;
    expect(endless.run.arsenal).toMatchObject({ blaster: true, bullets: base, capacity: base });
    const w = newWorld({ startLevel: 75 });
    enterEndless(w);
    expect(w.run.arsenal.blaster).toBe(true);
    expect(w.run.unlocks.has('ammoStorage')).toBe(true);
  });

  it('gives a dev practice start the rewards of bosses already passed', () => {
    const w = startRun(config(), { seed: 1, mode: 'campaign', assist: false, startLevel: 62, practiceRewards: true });
    expect([...w.run.unlocks].sort()).toEqual(['ammoStorage', 'extendedPower', 'ionPulse', 'radar', 'shield']);
    expect(w.run.arsenal.capacity).toBe(20);
    const plain = newWorld({ startLevel: 62 });
    expect(plain.run.unlocks.size).toBe(0);
  });

  it('keeps saved settings from before the fire action, adding its default key', () => {
    const store = new VersionedStorage(new MemoryStore());
    const old = defaultSettings();
    const bindings = Object.fromEntries(Object.entries(old.bindings).filter(([action]) => action !== 'fire'));
    store.write(STORAGE_KEYS.settings, { ...old, muted: true, bindings });
    const loaded = loadSettings(store);
    expect(loaded.muted).toBe(true);
    expect(loaded.bindings.fire).toEqual(['Space', 'ControlRight']);
  });
});
