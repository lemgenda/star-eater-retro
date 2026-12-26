import { describe, expect, it } from 'vitest';
import { damageShip, newlyReached, rescaled, type SandboxTarget } from '../../sandbox/bot-combat.ts';

const ship = (over: Partial<SandboxTarget> = {}): SandboxTarget => ({ hp: 1000, maxHp: 1000, shieldHp: 600, maxShieldHp: 600, shieldOn: true, ...over });

describe('damage from the bots of the sandbox', () => {
  it('goes to the shield first and the rest to the hull', () => {
    const target = ship({ shieldHp: 50 });
    expect(damageShip(target, 75)).toBe(true);
    expect(target).toMatchObject({ shieldHp: 0, hp: 975 });
  });

  it('leaves the hull alone while the shield holds', () => {
    const target = ship();
    expect(damageShip(target, 75)).toBe(false);
    expect(target).toMatchObject({ shieldHp: 525, hp: 1000 });
  });

  it.each([['empty', { shieldHp: 0 }], ['without points', { shieldHp: 0, maxShieldHp: 0 }]])('goes to the hull when the shield is %s', (_, over) => {
    const target = ship(over);
    expect(damageShip(target, 75)).toBe(true);
    expect(target).toMatchObject({ shieldHp: 0, hp: 925 });
  });

  it('goes past a shield that is switched off, which keeps its points', () => {
    const target = ship({ shieldOn: false });
    expect(damageShip(target, 75)).toBe(true);
    expect(target).toMatchObject({ shieldHp: 600, hp: 925 });
  });

  it('counts a beam by time, whatever the length of a frame', () => {
    const target = ship({ shieldOn: false });
    for (let frame = 0; frame < 60; frame++) damageShip(target, 120 / 60, 1 / 60);
    expect(target.hp).toBeCloseTo(880);
  });

  it('does nothing at zero and never takes more than the hull has', () => {
    const target = ship({ hp: 40, shieldOn: false });
    expect(damageShip(target, 0)).toBe(false);
    expect(target.hp).toBe(40);
    damageShip(target, 75);
    expect(target.hp).toBe(0);
  });
});

describe('a new maximum', () => {
  it('keeps the share that is left, and fills what had no maximum', () => {
    expect(rescaled(300, 600, 1000)).toBe(500);
    expect(rescaled(0, 600, 1000)).toBe(0);
    expect(rescaled(600, 600, 0)).toBe(0);
    expect(rescaled(0, 0, 600)).toBe(600);
  });
});

describe('an Ion Pulse', () => {
  it('hits each bot once, also after another one is destroyed', () => {
    const bots = [{ x: 10, y: 0, r: 5 }, { x: 20, y: 0, r: 5 }, { x: 90, y: 0, r: 5 }];
    const [first, second, third] = bots;
    const pulse = { x: 0, y: 0, r: 30, hits: new Set<(typeof bots)[number]>() };
    expect(newlyReached(pulse, bots)).toEqual([first, second]);
    bots.shift();
    expect(newlyReached(pulse, bots)).toEqual([]);
    pulse.r = 100;
    expect(newlyReached(pulse, bots)).toEqual([third]);
  });
});
