/**
 * Endless damage resolution (spec 20.5, prompt pack Stage 5): a boundary
 * test for every numbered rule, the continuous form for beams, and the
 * campaign's one life per hit.
 */
import { describe, expect, it } from 'vitest';
import { resolvePlayerHit } from '../../js/modules/combat/damage.ts';
import { newHealthPool, resolveHit, type Absorption } from '../../js/modules/combat/health-pool.ts';
import { absorptionOf } from '../../js/modules/endless/endless-damage.ts';
import type { HealthPool } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const cfg = config();
const NO_SHIP = { shieldMax: 0, shieldRegen: 0, hullMax: 0 };

/** Shield 50 of 100, hull 80 of 100. */
function pool(): HealthPool {
  const p = newHealthPool(cfg.endless, NO_SHIP, 100);
  p.shield = 50;
  p.hull = 80;
  return p;
}

/** Shield up, DA 5 (Shield Generators level 5), no armour, a hull hit costs at least 1. */
const ON: Absorption = { active: true, absorb: 5, repair: 5, armour: 0, minHull: 1 };

describe('damage resolution (spec 20.5)', () => {
  it('rule 1: a shield that is off absorbs nothing and repairs nothing', () => {
    const p = pool();
    expect(resolveHit(p, 20, { ...ON, active: false })).toEqual({ shieldLost: 0, hullLost: 20, repaired: 0 });
    expect(p).toMatchObject({ shield: 50, hull: 60 });
  });

  it('rule 1: a depleted shield absorbs nothing and repairs nothing', () => {
    const p = pool();
    p.shield = 0;
    expect(resolveHit(p, 20, ON)).toEqual({ shieldLost: 0, hullLost: 20, repaired: 0 });
  });

  it('rule 2: damage just below DA skips the shield and goes to the hull', () => {
    const p = pool();
    expect(resolveHit(p, 4.99, ON)).toMatchObject({ shieldLost: 0, repaired: 0 });
    expect(p.hull).toBeCloseTo(75.01);
    expect(p.shield).toBe(50);
  });

  it('rules 3 and 6: damage equal to DA leaves a rest of zero, which repairs while the shield is up', () => {
    const p = pool();
    expect(resolveHit(p, 5, ON)).toEqual({ shieldLost: 0, hullLost: 0, repaired: 5 });
    expect(p).toMatchObject({ shield: 50, hull: 85 });
  });

  it('rules 3 and 4: damage above DA takes the rest from the shield and repairs the hull by L', () => {
    const p = pool();
    expect(resolveHit(p, 6, ON)).toEqual({ shieldLost: 1, hullLost: 0, repaired: 5 });
    expect(p).toMatchObject({ shield: 49, hull: 85 });
  });

  it('rule 4: exact absorption empties the shield and still repairs', () => {
    const p = pool();
    expect(resolveHit(p, 55, ON)).toEqual({ shieldLost: 50, hullLost: 0, repaired: 5 });
    expect(p).toMatchObject({ shield: 0, hull: 85 });
  });

  it('rule 5: an overflow of 1 reaches the hull with no repair', () => {
    const p = pool();
    expect(resolveHit(p, 56, ON)).toEqual({ shieldLost: 50, hullLost: 1, repaired: 0 });
    expect(p).toMatchObject({ shield: 0, hull: 79 });
  });

  it('caps the repair at the hull maximum', () => {
    const p = pool();
    p.hull = 98;
    expect(resolveHit(p, 10, ON).repaired).toBe(2);
    expect(p.hull).toBe(100);
  });

  it('rule 7: Armour Plating reduces hull damage once, after the shield, and a hull hit costs at least 1', () => {
    const p = pool();
    expect(resolveHit(p, 76, { ...ON, armour: 0.5 }).hullLost).toBe(10.5);
    expect(p.shield).toBe(0);
    expect(resolveHit(p, 1.5, { ...ON, active: false, armour: 0.5 }).hullLost).toBe(1);
    expect(resolveHit(p, 100, { ...ON, active: false, armour: 0.5 }).hullLost).toBe(50);
  });

  it('never takes the hull below 0', () => {
    const p = pool();
    expect(resolveHit(p, 1000, { ...ON, active: false }).hullLost).toBe(80);
    expect(p.hull).toBe(0);
  });
});

describe('damage resolution in a run', () => {
  it('reads DA, repair and armour from the run components', () => {
    const w = newWorld({ mode: 'endless' });
    w.run.components.shieldGenerators = 4;
    w.run.components.armourPlating = 10;
    w.powers.shield.status = 'active';
    expect(absorptionOf(w)).toEqual({ active: true, absorb: 5, repair: 5, armour: 0.5, minHull: 1 });
  });

  it('scales absorption, repair and the least hull cost by the tick for continuous damage', () => {
    const w = newWorld({ mode: 'endless' });
    expect(absorptionOf(w, 0.5)).toMatchObject({ absorb: 0.5, repair: 0.5, minHull: 0.5 });
  });

  it('lets a beam meet the same rules as a hit of its per-second damage', () => {
    const w = newWorld({ mode: 'endless' });
    w.powers.shield.status = 'active';
    w.player.invulnerable = 0;
    const health = w.player.health;
    if (health === null) throw new Error('no pool');
    const dt = 1 / 60;
    for (let i = 0; i < 60; i++) resolvePlayerHit(w, 'beam', null, 30 * dt, dt);
    expect(health.shield).toBeCloseTo(100 - 29);
    expect(health.hull).toBe(100);
  });

  it('keeps the campaign at one life per hit', () => {
    const w = newWorld({ startLevel: 5 });
    const lives = w.player.lives;
    w.player.invulnerable = 0;
    expect(resolvePlayerHit(w, 'projectile', null, 1)).toBe('lifeLost');
    expect(w.player.lives).toBe(lives - 1);
    w.player.invulnerable = 0;
    w.powers.shield.status = 'active';
    expect(resolvePlayerHit(w, 'projectile', null, 1000)).toBe('absorbed');
    expect(w.player.lives).toBe(lives - 1);
  });
});
