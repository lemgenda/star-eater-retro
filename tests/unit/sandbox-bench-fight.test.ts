import { describe, expect, it, vi } from 'vitest';
import { shipAppearanceConfig } from '../../shared/ship-appearance.ts';
import { shipMountToArena } from '../../shared/ship-mount-geometry.ts';
import { BenchFight, type FightFrame } from '../../sandbox/bench-fight.ts';
import { SHIP_SIZE } from '../../sandbox/game-arena.ts';
import { beamNumbers, blasterNumbers, pulseNumbers, type WeaponSliders } from '../../sandbox/weapon-numbers.ts';
import { SLIDERS } from '../helpers/sandbox.ts';

const DT = 1 / 60;
const QUIET: FightFrame = { firing: false, botsShoot: false, botWeapon: 'projectile', shot: { kind: 'burst', skin: null } };
const mounts = shipAppearanceConfig.mounts.modern;

/** The ship in the middle of 800 x 600, looking up, without bots. */
function bench(sliders: WeaponSliders = SLIDERS.start) {
  const shown = { fired: vi.fn(), shotHit: vi.fn(), enemyShotHit: vi.fn(), shipHit: vi.fn(), killed: vi.fn() };
  const fight = new BenchFight({ size: () => ({ width: 800, height: 600 }), sliders, mounts: () => mounts, shown, random: () => 0.5 });
  fight.clearBots();
  const run = (seconds: number, frame: Partial<FightFrame> = {}): void => {
    for (let i = 0; i < Math.round(seconds / DT); i++) fight.step(DT, { ...QUIET, ...frame });
  };
  const botAt = (x: number, y: number) => {
    fight.spawnBot();
    const bot = fight.drones.at(-1);
    if (bot === undefined) throw new Error('No bot came');
    return Object.assign(bot, { x, y, vx: 0, vy: 0 });
  };
  const enemyShotAt = (x: number, y: number): void => { fight.enemyProjs.push({ x, y, vx: 0, vy: 0, life: 3, dmg: 75 }); };
  return { fight, shown, run, botAt, enemyShotAt };
}

describe('beam of the workbench', () => {
  it.each([['one beam from the nose', SLIDERS.start, 'noseEmitter'], ['two from the tips of the wings', SLIDERS.best, 'wingTipLasers']] as const)('starts %s', (_, sliders, module) => {
    const { fight } = bench(sliders);
    fight.startBeam();
    expect(fight.beams(DT, []).map(({ from }) => from)).toEqual(mounts.modules[module].map((mount) => shipMountToArena(fight.ship, fight.ship.angle, SHIP_SIZE, mount)));
  });

  it('grows with its speed up to its reach', () => {
    const { fight, run } = bench();
    const { range, reachSpeed } = beamNumbers(SLIDERS.start);
    const length = (): number => {
      const [beam] = fight.beams(DT, []);
      return beam === undefined ? 0 : Math.hypot(beam.to.x - beam.from.x, beam.to.y - beam.from.y);
    };
    fight.startBeam();
    run(0.1);
    expect(length()).toBeCloseTo(Math.min(range, reachSpeed * 0.1), 3);
    run(5);
    expect(length()).toBeCloseTo(range, 3);
  });

  it('hurts the bot it ends at and clears enemy shots only up to there', () => {
    const { fight, run, botAt, enemyShotAt } = bench();
    fight.startBeam();
    run(5);
    const bot = botAt(400, 200);
    enemyShotAt(400, 240);
    enemyShotAt(400, 100);
    expect(fight.beams(DT, [])).toMatchObject([{ blocker: 'drone', opacity: 1 }]);
    expect(bot.hp).toBeCloseTo(600 - beamNumbers(SLIDERS.start).damagePerSecond * DT, 5);
    expect(fight.enemyProjs.map(({ y }) => y)).toEqual([100]);
  });

  it('swings once more at its best, which fades and hurts nothing, and then goes out', () => {
    const { fight, run, botAt } = bench(SLIDERS.best);
    fight.startBeam();
    run(5);
    fight.toggleBeam();
    run(0.5);
    const bot = botAt(400, 200);
    const [left, right] = fight.beams(DT, []);
    expect(left?.opacity).toBeCloseTo(0.5, 1);
    expect(left?.to.x).toBeLessThan(right?.to.x ?? 0);
    expect(bot.hp).toBe(600);
    run(0.6);
    expect(fight.ship.beamOn).toBe(false);
    expect(fight.beams(DT, [])).toEqual([]);
  });

  it('goes out at once below its best', () => {
    const { fight } = bench();
    fight.toggleBeam();
    expect(fight.ship.beamOn).toBe(true);
    fight.toggleBeam();
    expect(fight.ship.beamOn).toBe(false);
  });
});

describe('Ion Pulse of the workbench', () => {
  it('grows from nothing to its radius and waits before the next', () => {
    const { fight, run } = bench();
    const { radius, cooldown } = pulseNumbers(SLIDERS.start, false);
    fight.fireIon();
    fight.fireIon();
    expect(fight.pulses).toMatchObject([{ r: 0, maxR: radius, x: 400, y: 300 }]);
    expect(fight.ship.ionCd).toBe(cooldown);
    run(10);
    expect(fight.pulses).toEqual([]);
  });

  it('clears an enemy shot in the same frame in which it would hit the ship', () => {
    const { fight, run, enemyShotAt } = bench();
    enemyShotAt(400, 302);
    fight.fireIon();
    run(DT);
    expect(fight.enemyProjs).toEqual([]);
    expect(fight.ship.shieldHp).toBe(600);
  });

  it('pushes and hurts a bot once', () => {
    const { fight, run, botAt } = bench();
    const { damage, push } = pulseNumbers(SLIDERS.start, false);
    const bot = botAt(440, 300);
    fight.fireIon();
    run(2);
    expect(bot).toMatchObject({ hp: 600 - damage, x: 440 + push, y: 300 });
  });

  it('sends one echo after the delay, which sends none', () => {
    const { fight, run } = bench(SLIDERS.best);
    const { radius, speed, echoDelay } = pulseNumbers(SLIDERS.best, false);
    fight.fireIon();
    run(radius / speed + 2 * DT);
    expect(fight.pulses).toEqual([]);
    run(echoDelay + DT);
    expect(fight.pulses).toMatchObject([{ isEcho: true, dmg: 50 }]);
    run(radius / speed + echoDelay + 1);
    expect(fight.pulses).toEqual([]);
  });
});

describe('bots and shots of the workbench', () => {
  it('fires while the key is down, as often as the blaster can, and hits', () => {
    const { fight, shown, run, botAt } = bench();
    const { damage } = blasterNumbers(SLIDERS.start);
    const bot = botAt(400, 200);
    run(DT, { firing: true });
    expect(shown.fired).toHaveBeenCalledOnce();
    run(0.5);
    expect(shown.shotHit).toHaveBeenCalledTimes(mounts.modules.noseBlasters.length);
    expect(bot.hp).toBe(600 - damage * mounts.modules.noseBlasters.length);
    expect(fight.projectiles).toEqual([]);
  });

  it('brings a destroyed bot back after a second, but not after the bots were cleared', () => {
    const { fight, shown, run, botAt } = bench();
    botAt(200, 200).hp = 0;
    run(DT);
    expect(shown.killed).toHaveBeenCalledOnce();
    run(0.9);
    expect(fight.drones).toHaveLength(0);
    run(0.2);
    expect(fight.drones).toHaveLength(1);
    for (const bot of fight.drones) bot.hp = 0;
    run(DT);
    fight.clearBots();
    run(2);
    expect(fight.drones).toHaveLength(0);
  });

  it.each(['projectile', 'beam', 'pulse'])('lets the bots attack with the %s', (botWeapon) => {
    const { fight, run, botAt } = bench();
    botAt(400, 200);
    run(4, { botsShoot: true, botWeapon });
    expect(fight.ship.shieldHp).toBeLessThan(600);
  });

  it('keeps the share of shield, hull and bots when a maximum changes', () => {
    const { fight, botAt } = bench();
    const bot = botAt(200, 200);
    bot.hp = 300;
    fight.ship.shieldHp = 300;
    fight.ship.hp = 250;
    fight.setBotHealth(1000);
    fight.setShield(1000);
    fight.setHull(2000);
    expect(bot).toMatchObject({ hp: 500, maxHp: 1000 });
    expect(fight.ship).toMatchObject({ shieldHp: 500, maxShieldHp: 1000, hp: 500, maxHp: 2000 });
    fight.resetShip();
    expect(fight.ship).toMatchObject({ shieldHp: 1000, hp: 2000, x: 400, y: 300 });
  });
});
