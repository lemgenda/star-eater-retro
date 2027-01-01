/**
 * The fight of the workbench: the ship and its weapons against the bots. It
 * moves and hits; the page draws it, flies the ship and reads the controls.
 */
import { type BeamPoint, distancePointToSegment } from '../shared/beam-geometry.ts';
import { type ShipMountTable, shipMountToArena } from '../shared/ship-mount-geometry.ts';
import type { ProjectileKind } from '../js/modules/world/types.ts';
import { beamEnd } from './beam-path.ts';
import { damageShip, newlyReached, rescaled } from './bot-combat.ts';
import { type GameArena, SHIP_SIZE, type SandboxObstacle } from './game-arena.ts';
import { beamNumbers, blasterNumbers, pulseNumbers, type WeaponSliders } from './weapon-numbers.ts';

interface Shot {
  x: number;
  y: number;
  readonly vx: number;
  readonly vy: number;
  dist: number;
  readonly maxDist: number;
  readonly dmg: number;
}

interface EnemyShot {
  x: number;
  y: number;
  readonly vx: number;
  readonly vy: number;
  life: number;
  readonly dmg: number;
}

interface Bot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  readonly r: number;
  cd: number;
  beam: boolean;
}

interface Pulse {
  readonly x: number;
  readonly y: number;
  r: number;
  readonly maxR: number;
  readonly speed: number;
  readonly dmg: number;
  readonly push: number;
  readonly isEcho: boolean;
  readonly enemy: boolean;
  readonly hits: Set<Bot>;
  hitShip: boolean;
}

interface Floater {
  readonly x: number;
  y: number;
  readonly txt: string;
  readonly col: string;
  life: number;
}

/** What the controls say about one frame. */
export interface FightFrame {
  readonly firing: boolean;
  readonly botsShoot: boolean;
  readonly botWeapon: string;
  /** What the shots of the bots look like. */
  readonly shot: { readonly kind: ProjectileKind; readonly skin: string | null };
}

export interface FightBeam {
  readonly from: BeamPoint;
  readonly to: BeamPoint;
  readonly blocker: 'drone' | SandboxObstacle['type'] | null;
  readonly width: number;
  readonly opacity: number;
}

interface FightOptions {
  readonly size: () => { readonly width: number; readonly height: number };
  readonly sliders: WeaponSliders;
  readonly mounts: () => ShipMountTable;
  readonly shown: Pick<GameArena, 'fired' | 'shotHit' | 'enemyShotHit' | 'shipHit' | 'killed'>;
  readonly random?: () => number;
}

/** How far the beam swings after it is switched off, and in how many seconds. */
const SWEEP = (100 * Math.PI) / 180;
const SWEEP_SECONDS = 1;
const FIRST_BOTS = 3;
const BOT_RADIUS = 24;
/** Seconds until a destroyed bot comes back. */
const RESPAWN = 1;
/** How near the middle of the ship a shot of a bot hits. */
const SHIP_REACH = 22;
const WALL = 40;

/** From the last to the first, so that an item may leave the list on the way. */
function eachFromEnd<T>(list: T[], visit: (item: T) => 'keep' | 'remove'): void {
  for (let i = list.length - 1; i >= 0; i--) {
    const item = list[i];
    if (item !== undefined && visit(item) === 'remove') list.splice(i, 1);
  }
}

export class BenchFight {
  readonly ship = {
    x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, angVel: 0, bank: 0,
    hp: 1000, maxHp: 1000, shieldHp: 600, maxShieldHp: 600, shieldOn: true,
    beamOn: false, beamTimer: 0, beamSweep: 0, beamClosing: false,
    fireTimer: 0, ionCd: 0, ionWait: 0,
  };

  readonly settings = { botHp: 600, projectileDamage: 75, beamDamage: 120, pulseDamage: 20 };
  readonly projectiles: Shot[] = [];
  readonly enemyProjs: EnemyShot[] = [];
  readonly pulses: Pulse[] = [];
  readonly drones: Bot[] = [];
  readonly floaters: Floater[] = [];
  readonly #options: FightOptions;
  readonly #random: () => number;
  /** Seconds until each destroyed bot is back. */
  #respawns: number[] = [];
  #echoIn: number | null = null;

  constructor(options: FightOptions) {
    this.#options = options;
    this.#random = options.random ?? Math.random;
    this.#centre();
    for (let i = 0; i < FIRST_BOTS; i++) this.spawnBot();
  }

  #centre(): void {
    const { width, height } = this.#options.size();
    Object.assign(this.ship, { x: width / 2, y: height / 2 });
  }

  spawnBot(): void {
    const { width, height } = this.#options.size();
    const random = this.#random;
    this.drones.push({
      x: 110 + random() * Math.max(120, width - 220),
      y: 90 + random() * Math.max(120, height - 180),
      vx: (random() - 0.5) * 45,
      vy: (random() - 0.5) * 45,
      hp: this.settings.botHp, maxHp: this.settings.botHp, r: BOT_RADIUS, cd: 1.2 + random() * 1.4, beam: false,
    });
  }

  /** Takes the bots away with everything they fired; none comes back. */
  clearBots(): void {
    this.drones.length = 0;
    this.enemyProjs.length = 0;
    this.#respawns = [];
    eachFromEnd(this.pulses, (pulse) => (pulse.enemy ? 'remove' : 'keep'));
  }

  resetShip(): void {
    const { ship } = this;
    this.#centre();
    Object.assign(ship, { vx: 0, vy: 0, angVel: 0, bank: 0, hp: ship.maxHp, shieldHp: ship.maxShieldHp });
  }

  setBotHealth(max: number): void {
    this.settings.botHp = max;
    for (const bot of this.drones) Object.assign(bot, { hp: rescaled(bot.hp, bot.maxHp, max), maxHp: max });
  }

  setShield(max: number): void {
    const { ship } = this;
    ship.shieldHp = rescaled(ship.shieldHp, ship.maxShieldHp, max);
    ship.maxShieldHp = max;
  }

  setHull(max: number): void {
    const { ship } = this;
    ship.hp = rescaled(ship.hp, ship.maxHp, max);
    ship.maxHp = max;
  }

  startBeam(): void {
    Object.assign(this.ship, { beamOn: true, beamTimer: 0, beamSweep: 0, beamClosing: false });
  }

  /** The beam key: on, or off; at its best the beam swings once more before it goes out. */
  toggleBeam(): void {
    const { ship } = this;
    if (!ship.beamOn) this.startBeam();
    else if (this.#options.sliders.beamDmg === 10) ship.beamClosing = true;
    else this.#endBeam();
  }

  #endBeam(): void {
    Object.assign(this.ship, { beamOn: false, beamTimer: 0, beamSweep: 0, beamClosing: false });
  }

  fireIon(): void {
    if (this.ship.ionCd > 0) return;
    const { cooldown } = this.#pulse(false);
    this.ship.ionCd = cooldown;
    this.ship.ionWait = cooldown;
  }

  #pulse(isEcho: boolean): ReturnType<typeof pulseNumbers> {
    const pulse = pulseNumbers(this.#options.sliders, isEcho);
    const { x, y } = this.ship;
    this.pulses.push({ x, y, r: 0, maxR: pulse.radius, speed: pulse.speed, dmg: pulse.damage, push: pulse.push, isEcho, enemy: false, hits: new Set(), hitShip: false });
    return pulse;
  }

  fireShots(): void {
    const { ship } = this;
    const blaster = blasterNumbers(this.#options.sliders);
    // A shot takes the speed of the ship with it and flies for a fixed time.
    const vx = ship.vx + Math.cos(ship.angle) * blaster.speed;
    const vy = ship.vy + Math.sin(ship.angle) * blaster.speed;
    const maxDist = Math.hypot(vx, vy) * (blaster.range / blaster.speed);
    // From the same mount points as the game.
    const { modules } = this.#options.mounts();
    const guns = [...(blaster.wings ? modules.innerWingBlasters : modules.noseBlasters), ...(blaster.thirdNose ? modules.thirdNoseBlaster : [])];
    const origins = guns.map((mount) => shipMountToArena(ship, ship.angle, SHIP_SIZE, mount));
    const [first] = origins;
    if (first !== undefined) this.#options.shown.fired(first.x, first.y, ship.angle);
    for (const { x, y } of origins) this.projectiles.push({ x, y, vx, vy, dist: 0, maxDist, dmg: blaster.damage });
  }

  /** Everything but the flight of the ship and its beams. */
  step(dt: number, frame: FightFrame): void {
    this.#stepWeapons(dt, frame.firing);
    this.#stepShots(dt);
    // Hostile shots move first, but touch the ship only after the Ion Pulse
    // had its chance to clear the ones its front reaches.
    eachFromEnd(this.enemyProjs, (shot) => {
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      shot.life -= dt;
      return shot.life <= 0 ? 'remove' : 'keep';
    });
    this.#stepPulses(dt);
    this.#landEnemyShots(frame.shot);
    this.#stepBots(dt, frame);
    eachFromEnd(this.floaters, (floater) => {
      floater.y -= 26 * dt;
      floater.life -= dt;
      return floater.life <= 0 ? 'remove' : 'keep';
    });
  }

  #stepWeapons(dt: number, firing: boolean): void {
    const { ship } = this;
    ship.fireTimer -= dt;
    if (firing && ship.fireTimer <= 0) {
      ship.fireTimer = blasterNumbers(this.#options.sliders).interval;
      this.fireShots();
    }
    if (ship.beamClosing) {
      ship.beamSweep += (SWEEP / SWEEP_SECONDS) * dt;
      if (ship.beamSweep >= SWEEP) this.#endBeam();
    } else if (ship.beamOn) ship.beamTimer += dt;
    ship.ionCd = Math.max(0, ship.ionCd - dt);
  }

  #stepShots(dt: number): void {
    eachFromEnd(this.projectiles, (shot) => {
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      shot.dist += Math.hypot(shot.vx * dt, shot.vy * dt);
      const bot = this.drones.find((one) => Math.hypot(shot.x - one.x, shot.y - one.y) < one.r + 6);
      if (bot === undefined) return shot.dist >= shot.maxDist ? 'remove' : 'keep';
      bot.hp -= shot.dmg;
      this.floaters.push({ x: bot.x, y: bot.y - 20, txt: `-${String(Math.round(shot.dmg))}`, col: '#38bdf8', life: 0.75 });
      this.#options.shown.shotHit(shot.x, shot.y, Math.atan2(shot.vy, shot.vx));
      return 'remove';
    });
  }

  #stepPulses(dt: number): void {
    // The second ring waits from the end of the first; then it grows like it.
    if (this.#echoIn !== null) {
      this.#echoIn -= dt;
      if (this.#echoIn <= 0) {
        this.#echoIn = null;
        this.#pulse(true);
      }
    }
    eachFromEnd(this.pulses, (pulse) => {
      pulse.r = Math.min(pulse.maxR, pulse.r + pulse.speed * dt);
      if (pulse.enemy) this.#pulseReachesShip(pulse, dt);
      else this.#pulseReachesBots(pulse);
      if (pulse.r < pulse.maxR) return 'keep';
      const { echoes, echoDelay } = pulseNumbers(this.#options.sliders, false);
      if (!pulse.enemy && !pulse.isEcho && echoes) this.#echoIn = echoDelay;
      return 'remove';
    });
  }

  #pulseReachesShip(pulse: Pulse, dt: number): void {
    const { ship } = this;
    if (pulse.hitShip || Math.abs(Math.hypot(ship.x - pulse.x, ship.y - pulse.y) - pulse.r) > pulse.speed * dt + SHIP_REACH) return;
    pulse.hitShip = true;
    if (damageShip(ship, pulse.dmg)) this.#options.shown.shipHit();
  }

  #pulseReachesBots(pulse: Pulse): void {
    // Ion Pulse clears every hostile projectile the front reaches.
    eachFromEnd(this.enemyProjs, (shot) => (Math.hypot(shot.x - pulse.x, shot.y - pulse.y) <= pulse.r + 4 ? 'remove' : 'keep'));
    const { width, height } = this.#options.size();
    for (const bot of newlyReached(pulse, this.drones)) {
      bot.hp -= pulse.dmg;
      const away = Math.atan2(bot.y - pulse.y, bot.x - pulse.x);
      // At once, as in the game.
      bot.x = Math.min(width - WALL, Math.max(WALL, bot.x + Math.cos(away) * pulse.push));
      bot.y = Math.min(height - WALL, Math.max(WALL, bot.y + Math.sin(away) * pulse.push));
    }
  }

  /** After the pulses, so that a shot cannot hit in the frame a ring destroys it. */
  #landEnemyShots({ kind, skin }: FightFrame['shot']): void {
    const { ship } = this;
    const { shown } = this.#options;
    eachFromEnd(this.enemyProjs, (shot) => {
      if (Math.hypot(shot.x - ship.x, shot.y - ship.y) >= SHIP_REACH) return 'keep';
      shown.enemyShotHit(shot.x, shot.y, Math.atan2(shot.vy, shot.vx), kind, skin);
      if (damageShip(ship, shot.dmg)) shown.shipHit();
      return 'remove';
    });
  }

  #stepBots(dt: number, { botsShoot, botWeapon }: FightFrame): void {
    const { width, height } = this.#options.size();
    const waiting = this.#respawns.map((seconds) => seconds - dt);
    this.#respawns = waiting.filter((seconds) => seconds > 0);
    eachFromEnd(this.drones, (bot) => {
      bot.x += bot.vx * dt;
      bot.y += bot.vy * dt;
      bot.vx *= 0.5 ** dt;
      bot.vy *= 0.5 ** dt;
      if (bot.x < WALL || bot.x > width - WALL) bot.vx *= -1;
      if (bot.y < WALL || bot.y > height - WALL) bot.vy *= -1;
      bot.beam = false;
      if (botsShoot) this.#attack(bot, botWeapon, dt);
      if (bot.hp > 0) return 'keep';
      this.#options.shown.killed(bot);
      this.#respawns.push(RESPAWN);
      return 'remove';
    });
    for (const seconds of waiting) if (seconds <= 0) this.spawnBot();
  }

  #attack(bot: Bot, weapon: string, dt: number): void {
    const { ship, settings } = this;
    bot.cd -= dt;
    if (weapon === 'beam') {
      if (bot.cd <= 1.1) {
        bot.beam = true;
        damageShip(ship, settings.beamDamage * dt, dt);
      }
      if (bot.cd <= 0) bot.cd = 3;
      return;
    }
    if (bot.cd > 0) return;
    if (weapon === 'projectile') {
      bot.cd = 1.8;
      const aim = Math.atan2(ship.y - bot.y, ship.x - bot.x);
      this.enemyProjs.push({ x: bot.x, y: bot.y, vx: Math.cos(aim) * 260, vy: Math.sin(aim) * 260, life: 3, dmg: settings.projectileDamage });
    } else if (weapon === 'pulse') {
      bot.cd = 3.5;
      this.pulses.push({ x: bot.x, y: bot.y, r: 10, maxR: 200, speed: 180, dmg: settings.pulseDamage, push: 120, isEcho: false, enemy: true, hits: new Set(), hitShip: false });
    }
  }

  /** The beams of the ship in this frame, and what they do on their way. */
  beams(dt: number, obstacles: readonly SandboxObstacle[]): FightBeam[] {
    const { ship } = this;
    if (!ship.beamOn) return [];
    const { range, reachSpeed, width, dual, damagePerSecond } = beamNumbers(this.#options.sliders);
    const reach = Math.min(range, reachSpeed * ship.beamTimer);
    const { wingTipLasers, noseEmitter } = this.#options.mounts().modules;
    // As in the game, the sweep after the beam only looks like one: it fades and hurts nothing.
    const opacity = ship.beamClosing ? 1 - ship.beamSweep / SWEEP : 1;
    return (dual ? wingTipLasers : noseEmitter).map((mount, index) => {
      const from = shipMountToArena(ship, ship.angle, SHIP_SIZE, mount);
      const angle = ship.angle + (dual && index === 0 ? -ship.beamSweep : ship.beamSweep);
      const { to, bot, blocker } = beamEnd(from, { x: from.x + Math.cos(angle) * reach, y: from.y + Math.sin(angle) * reach }, width, obstacles, this.drones);
      if (!ship.beamClosing) {
        if (bot !== null) bot.hp -= damagePerSecond * dt;
        eachFromEnd(this.enemyProjs, (shot) => (distancePointToSegment(shot, from, to) <= width * 0.5 + 3 ? 'remove' : 'keep'));
      }
      return { from: { ...from }, to: { ...to }, blocker, width, opacity };
    });
  }
}
