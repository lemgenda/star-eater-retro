import { describe, expect, it } from 'vitest';
import { createBoss } from '../../js/modules/bosses/boss-system.ts';
import { collisionSystem } from '../../js/modules/combat/collision-system.ts';
import { bossDef } from '../../js/modules/config/game-config.ts';
import { spawnEnemyOfType } from '../../js/modules/enemies/director.ts';
import { ENDLESS_JUMP_SPAN, jumpToLevel } from '../../js/modules/progression/level-flow.ts';
import { newWorld } from '../helpers/world.ts';

describe('jumpToLevel', () => {
  it('jumps only in a warp run', () => {
    const plain = newWorld();
    expect(jumpToLevel(plain, 10)).toBe(false);
    expect(plain.run.level).toBe(1);
    const world = newWorld({ warp: true });
    expect(jumpToLevel(world, 30)).toBe(true);
    expect(world.run.level).toBe(30);
    expect(world.run.plan.level).toBe(30);
    expect(world.run.maxLevel).toBe(30);
  });

  it('keeps the jump inside the run mode', () => {
    const world = newWorld({ warp: true });
    expect(jumpToLevel(world, 0)).toBe(false);
    expect(jumpToLevel(world, 76)).toBe(false);
    const endless = newWorld({ warp: true, mode: 'endless' });
    const start = endless.config.progression.endless.startLevel;
    expect(jumpToLevel(endless, start - 1)).toBe(false);
    expect(jumpToLevel(endless, start + ENDLESS_JUMP_SPAN)).toBe(true);
    expect(jumpToLevel(endless, start + ENDLESS_JUMP_SPAN + 1)).toBe(false);
  });
});

describe('Killer Ram', () => {
  const rammingWorld = (killerRam: boolean): ReturnType<typeof newWorld> => {
    const w = newWorld({ killerRam });
    w.flow.phase = 'active';
    w.player.invulnerable = 0;
    return w;
  };

  it('destroys an enemy on contact and spares the ship', () => {
    const w = rammingWorld(true);
    const enemy = spawnEnemyOfType(w, 'rammer.teal', false);
    enemy.pos = { ...w.player.pos };
    enemy.spawning = 0;
    collisionSystem.update(w, 0);
    expect(enemy.dead).toBe(true);
    expect(w.player.lives).toBe(3);
  });

  it('ends a boss on contact', () => {
    const w = rammingWorld(true);
    w.flow.phase = 'bossFight';
    const boss = createBoss(w, bossDef(w.config, 'meteorCommander'), false, 0, 1);
    boss.pos = { ...w.player.pos };
    boss.move.fade = 0;
    w.bosses.push(boss);
    collisionSystem.update(w, 0);
    expect(boss.hp).toBe(0);
    expect(w.player.lives).toBe(3);
  });

  it('is off in a normal run', () => {
    const w = rammingWorld(false);
    const enemy = spawnEnemyOfType(w, 'rammer.teal', false);
    enemy.pos = { ...w.player.pos };
    enemy.spawning = 0;
    collisionSystem.update(w, 0);
    expect(enemy.dead).toBe(false);
  });
});
