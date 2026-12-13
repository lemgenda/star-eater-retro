/**
 * Endless damage resolution (spec 20.4, prompt pack Stage 5): a boundary
 * test for every numbered rule, the routing of every damage source, the
 * shield's recharge (O-01) and the campaign's unchanged life rule.
 */
import { describe, expect, it } from 'vitest';
import { newHealthPool, resolveDamage, type DamageGuard } from '../../js/modules/combat/health-pool.ts';
import { createBoss } from '../../js/modules/bosses/boss-system.ts';
import { collisionSystem } from '../../js/modules/combat/collision-system.ts';
import { bossDef } from '../../js/modules/config/game-config.ts';
import { resolvePlayerHit } from '../../js/modules/combat/damage.ts';
import { damageGuard, hitDamage, takeDamage } from '../../js/modules/endless/endless-damage.ts';
import { survivalSystem } from '../../js/modules/endless/survival.ts';
import type { HealthPool, World } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const rules = config().endless;

/** A pool of 100 shield and a hull of 100 out of 200, so repairs have room. */
function pool(): HealthPool {
  const p = newHealthPool(rules, { shieldMax: 100, shieldRegen: 0, hullMax: 200 });
  p.hull = 100;
  return p;
}

/** Shield Generators at level 4 (DA 4, repair 4), Armour Plating 0. */
const guard = (over: Partial<DamageGuard> = {}): DamageGuard => ({
  shieldActive: true,
  absorption: 4,
  repair: 4,
  armour: 0,
  scale: 1,
  ...over,
});

describe('damage resolution rules (spec 20.4)', () => {
  it('rule 1: an inactive shield neither absorbs nor repairs', () => {
    const p = pool();
    expect(resolveDamage(p, 10, guard({ shieldActive: false }))).toEqual({ shieldLost: 0, hullLost: 10, repaired: 0 });
    expect(p).toMatchObject({ shield: 100, hull: 90 });
  });

  it('rule 1: a depleted shield neither absorbs nor repairs', () => {
    const p = pool();
    p.shield = 0;
    expect(resolveDamage(p, 10, guard())).toEqual({ shieldLost: 0, hullLost: 10, repaired: 0 });
    expect(p.hull).toBe(90);
  });

  it('rule 2: a hit just below DA bypasses absorption and goes to the hull', () => {
    const p = pool();
    expect(resolveDamage(p, 3.9, guard())).toEqual({ shieldLost: 0, hullLost: 3.9, repaired: 0 });
    expect(p).toMatchObject({ shield: 100, hull: 96.1 });
  });

  it('rules 3 and 6: a hit equal to DA is absorbed whole and the shield repairs', () => {
    const p = pool();
    expect(resolveDamage(p, 4, guard())).toEqual({ shieldLost: 0, hullLost: 0, repaired: 4 });
    expect(p).toMatchObject({ shield: 100, hull: 104 });
  });

  it('rules 3 and 4: a hit just above DA costs the shield the rest and repairs by L', () => {
    const p = pool();
    expect(resolveDamage(p, 5, guard())).toEqual({ shieldLost: 1, hullLost: 0, repaired: 4 });
    expect(p).toMatchObject({ shield: 99, hull: 104 });
  });

  it('rule 4: the shield taking exactly its HP still repairs', () => {
    const p = pool();
    p.shield = 6;
    expect(resolveDamage(p, 10, guard())).toEqual({ shieldLost: 6, hullLost: 0, repaired: 4 });
    expect(p).toMatchObject({ shield: 0, hull: 104 });
  });

  it('rule 5: an overflow of 1 reaches the hull and stops the repair', () => {
    const p = pool();
    p.shield = 6;
    expect(resolveDamage(p, 11, guard())).toEqual({ shieldLost: 6, hullLost: 1, repaired: 0 });
    expect(p).toMatchObject({ shield: 0, hull: 99 });
  });

  it('rule 4: the repair stops at the hull maximum', () => {
    const p = pool();
    p.hull = 198;
    expect(resolveDamage(p, 10, guard()).repaired).toBe(2);
    expect(p.hull).toBe(200);
  });

  it('rule 7: Armour Plating reduces hull damage once, and a hit costs at least 1', () => {
    const p = pool();
    expect(resolveDamage(p, 25, guard({ shieldActive: false, armour: 9 })).hullLost).toBe(16);
    expect(resolveDamage(p, 10, guard({ shieldActive: false, armour: 9 })).hullLost).toBe(1);
    expect(resolveDamage(p, 3, guard({ shieldActive: false, armour: 9 })).hullLost).toBe(1);
    p.shield = 6;
    // Armour acts after the shield: the overflow of 10 loses 9 to it.
    expect(resolveDamage(p, 20, guard({ armour: 9 }))).toEqual({ shieldLost: 6, hullLost: 1, repaired: 0 });
  });

  it('scales absorption, repair, armour and the minimum per second for beams and hazards', () => {
    const dt = 1 / 60;
    const p = pool();
    // A 30/s beam against DA 4/s and an open shield: 26/s on the shield, 4/s repaired.
    const out = resolveDamage(p, 30 * dt, guard({ scale: dt }));
    expect(out.shieldLost).toBeCloseTo(26 * dt, 10);
    expect(out.repaired).toBeCloseTo(4 * dt, 10);
    const bare = pool();
    // With the shield down and 9 armour, 30/s costs the hull 21/s, never the 60/s a per-tick minimum would.
    expect(resolveDamage(bare, 30 * dt, guard({ shieldActive: false, armour: 9, scale: dt })).hullLost).toBeCloseTo(21 * dt, 10);
    expect(resolveDamage(bare, 5 * dt, guard({ shieldActive: false, armour: 9, scale: dt })).hullLost).toBeCloseTo(dt, 10);
  });

  it('does nothing for a hit of 0', () => {
    const p = pool();
    expect(resolveDamage(p, 0, guard())).toEqual({ shieldLost: 0, hullLost: 0, repaired: 0 });
  });
});

describe('the ship sets the guard from its components', () => {
  it('reads absorption and repair from Shield Generators and the reduction from Armour Plating', () => {
    const w = newWorld({ mode: 'endless' });
    expect(damageGuard(w, 1)).toEqual({ shieldActive: false, absorption: 1, repair: 0, armour: 0, scale: 1 });
    w.run.components.shieldGenerators = 10;
    w.run.components.armourPlating = 10;
    w.powers.shield.status = 'active';
    expect(damageGuard(w, 1)).toEqual({ shieldActive: true, absorption: 10, repair: 10, armour: 9, scale: 1 });
  });
});

describe('every Endless damage source goes through resolution', () => {
  const armoured = (): World => {
    const w = newWorld({ mode: 'endless' });
    w.run.components.armourPlating = 10;
    return w;
  };

  it.each([
    ['contact', 'contact'],
    ['projectile', 'bullet'],
    ['projectile', 'heavy'],
    ['projectile', 'bossShot'],
    ['boss', 'bossContact'],
  ] as const)('%s (%s) loses the armour reduction on the hull', (source, kind) => {
    const w = armoured();
    const amount = hitDamage(w, kind, 0);
    expect(takeDamage(w, source, amount)).toBe('damaged');
    expect(w.player.health?.hull).toBe(100 - Math.max(1, amount - 9));
  });

  it('a beam burns per second with the armour scaled to the tick', () => {
    const w = armoured();
    w.player.invulnerable = 0;
    const dt = 1 / 60;
    resolvePlayerHit(w, 'beam', null, hitDamage(w, 'beam', dt), dt);
    expect(w.player.health?.hull).toBeCloseTo(100 - 21 * dt, 10);
  });

  it('a boss body blow with the Shield power-up goes through the shield and pushes the ship off', () => {
    const w = newWorld({ mode: 'endless' });
    w.player.invulnerable = 0;
    w.flow.phase = 'bossFight';
    w.powers.shield.status = 'active';
    const boss = createBoss(w, bossDef(w.config, 'meteorCommander'), true, 0, 1);
    boss.move.fade = 0;
    boss.pos = { ...w.player.pos };
    const before = { ...w.player.pos };
    collisionSystem.update(w, 0);
    expect(w.player.health?.shield).toBeLessThan(100);
    expect(w.player.health?.hull).toBe(100);
    expect(w.player.pos).not.toEqual(before);
  });

  it('the invincible option still blocks every hit', () => {
    const w = newWorld({ mode: 'endless', invincible: true });
    expect(resolvePlayerHit(w, 'projectile', null, 50)).toBe('absorbed');
    expect(w.player.health).toMatchObject({ shield: rules.shield.start, hull: 100 });
  });
});

describe('the shield recharges with the Shield power-up (O-01)', () => {
  it('regenerates during the cooldown only', () => {
    const w = newWorld({ mode: 'endless' });
    w.flow.phase = 'active';
    const p = w.player.health;
    if (p === null) throw new Error('no pool');
    p.shield = 0;
    w.powers.shield.status = 'ready';
    survivalSystem.update(w, 10);
    expect(p.shield).toBe(0);
    w.powers.shield.status = 'active';
    survivalSystem.update(w, 10);
    expect(p.shield).toBe(0);
    w.powers.shield.status = 'cooldown';
    survivalSystem.update(w, 1);
    expect(p.shield).toBeCloseTo(rules.shield.regen, 10);
  });
});

describe('the campaign keeps one life per hit (spec 5.3)', () => {
  it('costs a life for any hit and none while the Shield power-up is active', () => {
    const w = newWorld({ startLevel: 20 });
    w.player.invulnerable = 0;
    const lives = w.player.lives;
    expect(resolvePlayerHit(w, 'projectile', null, 1)).toBe('lifeLost');
    expect(w.player.lives).toBe(lives - 1);
    w.player.invulnerable = 0;
    w.powers.shield.status = 'active';
    expect(resolvePlayerHit(w, 'contact', null, 999)).toBe('absorbed');
    expect(w.player.lives).toBe(lives - 1);
    expect(w.player.health).toBeNull();
  });
});
