/**
 * Headless Node.js JSON-lines RL bridge for StarEaterRetro.
 *
 * Uses the exact shared ship-flight-physics.js module from StarEaterRetro so
 * reinforcement learning rollouts match in-browser flight dynamics.
 *
 * Protocol (one JSON object per line on stdin -> one JSON object on stdout):
 *   {"cmd": "reset", "seed": 42}
 *   {"cmd": "step", "action": {"move_dir": 0..8, "aim_x": -1..1, "aim_y": -1..1,
 *                              "fire": 0|1, "dash": 0|1}}
 */

import readline from 'node:readline';
import { stepShipFlight } from '../shared/ship-flight-physics.js';

const DT = 1 / 60;
const MAX_STEPS = 3600;
const MAX_ENTITIES = 32;
const ARENA_HALF = 1.0;
const MERCY_RADIUS = 0.35;

const ROLE_REWARDS = {
  campaign: { survive: 0.002, hit: 0.25, kill: 1.0, star: 0.6, dmg: -0.4, safeDist: 0.0, shieldUse: 0.0 },
  autopilot: { survive: 0.01, hit: 0.0, kill: 0.0, star: 0.1, dmg: -1.5, safeDist: 0.015, shieldUse: 0.08 },
  shepherd: { survive: 0.008, hit: 0.1, kill: 0.3, star: 0.5, dmg: -1.0, safeDist: 0.01, shieldUse: 0.04 },
  ant: { survive: 0.004, hit: 0.05, kill: 0.2, star: 1.5, dmg: -0.6, safeDist: 0.005, shieldUse: 0.02 },
  hunter: { survive: 0.001, hit: 0.35, kill: 1.6, star: 0.2, dmg: -0.35, safeDist: 0.0, shieldUse: 0.0 },
  assassin: { survive: 0.002, hit: 0.45, kill: 2.0, star: 0.3, dmg: -0.4, safeDist: 0.0, shieldUse: 0.0 },
  admiral: { survive: -0.002, hit: -0.2, kill: -0.8, star: -0.4, dmg: 1.2, safeDist: -0.01, shieldUse: 0.0 },
};

const FLIGHT_SETTINGS = {
  turnSpeed: 4.2,
  spinInertia: 0.45,
  zeroG: true,
  driftPct: 0.72,
  acceleration: 1.65,
  brakeRatio: 0.8,
  maxSpeed: 0.78,
};

const MOVE_DIRS = [
  [0, 0],
  [0, -1],
  [0.7071, -0.7071],
  [1, 0],
  [0.7071, 0.7071],
  [0, 1],
  [-0.7071, 0.7071],
  [-1, 0],
  [-0.7071, -0.7071],
];

class SeededRng {
  constructor(seed) {
    this.state = (seed >>> 0) || 1;
  }

  next() {
    let x = this.state;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.state = x >>> 0;
    return this.state / 0x100000000;
  }

  uniform(lo, hi) {
    return lo + (hi - lo) * this.next();
  }
}

class HeadlessStarEaterSim {
  constructor() {
    this.rng = new SeededRng(42);
    this.reset(42);
  }

  reset(seed, role = 'campaign') {
    this.rng = new SeededRng(seed);
    this.role = ROLE_REWARDS[role] ? role : 'campaign';
    this.rw = ROLE_REWARDS[this.role];
    this.isCampaign = this.role === 'campaign';
    this.stepCount = 0;
    this.score = 0;
    this.wave = this.role === 'assassin' ? 4 : this.role === 'hunter' ? 3 : 1;
    this.level = 1;
    this.shipTier = 1;
    this.nextUpgradeScore = 250;
    this.levelStars = 0;
    this.levelStarQuota = 6;
    this.kills = 0;
    this.starsCollected = 0;

    this.player = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      angle: 0,
      angularVelocity: 0,
      bank: 0,
      lives: 3,
      maxLives: 3,
      hp: 1.0,
      shield: 1.0,
      shieldActive: 0,
      shieldCd: 0,
      fireCd: 0,
      dashCd: 0,
      invuln: 0,
      ammo: 1.0,
      alive: true,
    };

    this.enemies = [];
    this.projectiles = [];
    this.stars = [];
    this.spawnWave(this.wave);
    this.spawnStars(4);
    return this.buildObs();
  }

  spawnWave(wave) {
    const count = Math.min(12, 3 + wave);
    const isBossWave = wave > 0 && wave % 5 === 0;
    for (let i = 0; i < count; i += 1) {
      const a = this.rng.uniform(0, Math.PI * 2);
      const r = this.rng.uniform(0.55, 0.92);
      const roll = this.rng.next();
      const archetype = roll < 0.3 ? 'rusher' : roll < 0.6 ? 'sniper' : 'standard';
      const hpScale = archetype === 'rusher' ? 0.75 : archetype === 'sniper' ? 0.9 : 1.0;
      const fireCd =
        archetype === 'sniper'
          ? this.rng.uniform(0.35, 0.95)
          : archetype === 'rusher'
            ? this.rng.uniform(1.0, 2.0)
            : this.rng.uniform(0.5, 1.8);
      this.enemies.push({
        x: Math.cos(a) * r,
        y: Math.sin(a) * r,
        vx: 0,
        vy: 0,
        hp: (1.0 + 0.15 * (wave - 1)) * hpScale,
        fireCd,
        frozen: 0,
        radius: archetype === 'rusher' ? 0.038 : 0.045,
        archetype,
      });
    }
    if (isBossWave) {
      const a = this.rng.uniform(0, Math.PI * 2);
      this.enemies.push({
        x: Math.cos(a) * 0.8,
        y: Math.sin(a) * 0.8,
        vx: 0,
        vy: 0,
        hp: 4.5 + 0.5 * wave,
        fireCd: 0.45,
        frozen: 0,
        radius: 0.08,
        archetype: 'boss',
      });
    }
  }

  /**
   * Mercy rule: a lost life clears the enemy projectiles near the player.
   *
   * @template {{ x: number, y: number, friendly: boolean }} T
   * @param {T[]} projectiles
   * @returns {T[]}
   */
  withoutNearbyShots(projectiles) {
    const p = this.player;
    return projectiles.filter(
      (pr) => pr.friendly || Math.hypot(pr.x - p.x, pr.y - p.y) > MERCY_RADIUS
    );
  }

  /**
   * Applies one hit to the player and returns the reward for it.
   *
   * @param {{ x: number, y: number, frozen: number } | null} enemy
   *   The enemy that touched the ship, or null for a projectile.
   * @param {number} damage Hull damage outside campaign mode.
   * @returns {number}
   */
  applyPlayerHit(enemy, damage) {
    const p = this.player;
    if (this.isCampaign) {
      // Campaign damage.ts: Shield power-up blocks hits outright and freezes/knocks enemies.
      if (p.shieldActive > 0) {
        if (enemy) {
          const dx = enemy.x - p.x;
          const dy = enemy.y - p.y;
          const dist = Math.hypot(dx, dy) || 1e-6;
          enemy.x = Math.max(-ARENA_HALF, Math.min(ARENA_HALF, enemy.x + (dx / dist) * 0.22));
          enemy.y = Math.max(-ARENA_HALF, Math.min(ARENA_HALF, enemy.y + (dy / dist) * 0.22));
          enemy.frozen = Math.max(enemy.frozen, 2.5);
        }
        return 0;
      }
      if (p.invuln > 0) return 0;
      p.lives = Math.max(0, p.lives - 1);
      p.hp = p.lives / p.maxLives;
      p.invuln = 2.0;
      this.projectiles = this.withoutNearbyShots(this.projectiles);
      return this.rw.dmg * 1.5;
    }
    // Endless health-pool.ts: active shield absorbs damage; overflow hits hull.
    if (p.invuln > 0) return 0;
    if (p.shieldActive > 0 && p.shield > 0) {
      const absorbed = Math.min(p.shield, damage);
      p.shield -= absorbed;
      const overflow = damage - absorbed;
      if (overflow > 0) p.hp -= overflow;
    } else {
      p.hp -= damage;
    }
    p.invuln = 0.35;
    return this.rw.dmg;
  }

  spawnStars(count) {
    for (let i = 0; i < count; i += 1) {
      const roll = this.rng.next();
      const kind = roll < 0.2 ? 'powerup' : roll < 0.45 ? 'bonus_star' : 'star';
      const value = kind === 'powerup' ? 2.0 : kind === 'bonus_star' ? 1.5 : 1.0;
      const quotaWeight = kind === 'bonus_star' ? 2 : 1;
      this.stars.push({
        x: this.rng.uniform(-0.85, 0.85),
        y: this.rng.uniform(-0.85, 0.85),
        radius: kind === 'powerup' ? 0.038 : 0.032,
        kind,
        value,
        quotaWeight,
      });
    }
  }

  step(action) {
    this.stepCount += 1;
    let reward = this.rw.survive;
    const p = this.player;

    const moveIdx = Math.max(0, Math.min(8, Number(action?.move_dir ?? action?.move ?? 0) | 0));
    const [dx, dy] = MOVE_DIRS[moveIdx];
    const aimX = Math.max(-1, Math.min(1, Number(action?.aim_x ?? 1)));
    const aimY = Math.max(-1, Math.min(1, Number(action?.aim_y ?? 0)));
    const fire = Number(action?.fire ?? 0) > 0;
    const dash = Number(action?.dash ?? 0) > 0;

    // Convert desired movement vector into steer/thrust for stepShipFlight
    const desiredAngle = dx !== 0 || dy !== 0 ? Math.atan2(dy, dx) : p.angle;
    let angleDiff = desiredAngle - p.angle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    const steer = Math.max(-1, Math.min(1, angleDiff * 2.5));
    const thrust = dx !== 0 || dy !== 0 ? 1.0 : 0.0;

    const flight = stepShipFlight(
      {
        angle: p.angle,
        angularVelocity: p.angularVelocity,
        vx: p.vx,
        vy: p.vy,
        bank: p.bank,
      },
      { steer, thrust, brake: 0 },
      FLIGHT_SETTINGS,
      DT
    );
    p.angle = flight.angle;
    p.angularVelocity = flight.angularVelocity;
    p.bank = flight.bank;
    p.vx = flight.vx;
    p.vy = flight.vy;

    p.fireCd = Math.max(0, p.fireCd - DT);
    p.dashCd = Math.max(0, p.dashCd - DT);
    p.invuln = Math.max(0, p.invuln - DT);
    p.shieldActive = Math.max(0, p.shieldActive - DT);
    p.shieldCd = Math.max(0, p.shieldCd - DT);
    p.ammo = Math.min(1.0, p.ammo + 0.15 * DT);
    if (this.isCampaign) {
      p.shield = p.shieldActive > 0 ? p.shieldActive / 3.5 : p.shieldCd <= 0 ? 1.0 : 0.0;
    } else if (p.shieldActive <= 0) {
      p.shield = Math.min(1.0, p.shield + 0.12 * DT);
    }

    if (dash && p.dashCd <= 0) {
      if (this.isCampaign && p.shieldCd <= 0) {
        // Campaign: activate timed Shield power-up (blocks hits + freezes touching enemies).
        p.shieldActive = 3.5;
        p.shieldCd = 8.0;
        p.dashCd = 1.2;
        reward += this.rw.shieldUse;
      } else {
        const mag = Math.hypot(dx, dy) || 1;
        p.vx += (dx / mag) * 0.45;
        p.vy += (dy / mag) * 0.45;
        p.dashCd = 1.2;
        if (!this.isCampaign && p.shield > 0.15) {
          p.shieldActive = 1.8;
        }
        p.invuln = Math.max(p.invuln, 0.2);
        reward += this.rw.shieldUse;
      }
    }

    const prevStarDist =
      this.stars.length > 0
        ? Math.min(...this.stars.map((s) => Math.hypot(p.x - s.x, p.y - s.y)))
        : 0;

    p.x = Math.max(-ARENA_HALF, Math.min(ARENA_HALF, p.x + p.vx * DT));
    p.y = Math.max(-ARENA_HALF, Math.min(ARENA_HALF, p.y + p.vy * DT));

    // Penalize corner/wall hugging and outward wall-pinning; reward inward escape and star approach
    if (Math.abs(p.x) > 0.85 || Math.abs(p.y) > 0.85) {
      reward -= 0.08;
      const pushingOut =
        (Math.abs(p.x) > 0.85 && p.x * dx > 0) || (Math.abs(p.y) > 0.85 && p.y * dy > 0);
      if (pushingOut) {
        reward -= 0.02;
      } else if (dx !== 0 || dy !== 0) {
        reward += 0.015;
      }
    }
    if (this.stars.length > 0) {
      const nextStarDist = Math.min(...this.stars.map((s) => Math.hypot(p.x - s.x, p.y - s.y)));
      reward += (prevStarDist - nextStarDist) * 0.8;
    }

    if (fire && p.fireCd <= 0 && p.ammo >= 0.05) {
      const aimMag = Math.hypot(aimX, aimY) || 1;
      const ux = aimX / aimMag;
      const uy = aimY / aimMag;
      this.projectiles.push({
        x: p.x + ux * 0.04,
        y: p.y + uy * 0.04,
        vx: ux * 1.35,
        vy: uy * 1.35,
        friendly: true,
        ttl: 1.4,
      });
      p.fireCd = 0.14;
      p.ammo = Math.max(0, p.ammo - 0.04);
    }

    // Update enemies
    for (const e of this.enemies) {
      const ex = p.x - e.x;
      const ey = p.y - e.y;
      const dist = Math.hypot(ex, ey) || 1e-6;
      if (e.frozen > 0) {
        e.frozen = Math.max(0, e.frozen - DT);
      } else {
        e.vx = (ex / dist) * (0.22 + 0.015 * this.wave);
        e.vy = (ey / dist) * (0.22 + 0.015 * this.wave);
        e.x += e.vx * DT;
        e.y += e.vy * DT;
        e.fireCd -= DT;
        if (e.fireCd <= 0) {
          this.projectiles.push({
            x: e.x,
            y: e.y,
            vx: (ex / dist) * 0.65,
            vy: (ey / dist) * 0.65,
            friendly: false,
            ttl: 2.2,
          });
          e.fireCd = Math.max(0.65, 1.6 - 0.08 * this.wave);
        }
      }
      if (dist < e.radius + 0.035) {
        reward += this.applyPlayerHit(e, 0.25);
      }
      if (this.rw.safeDist !== 0) {
        reward += this.rw.safeDist * Math.min(1.0, dist);
      }
    }

    // Update projectiles & collisions
    const nextProj = [];
    const livesBefore = p.lives;
    for (const pr of this.projectiles) {
      pr.x += pr.vx * DT;
      pr.y += pr.vy * DT;
      pr.ttl -= DT;
      if (pr.ttl <= 0 || Math.abs(pr.x) > 1.1 || Math.abs(pr.y) > 1.1) {
        continue;
      }
      let hit = false;
      if (pr.friendly) {
        for (const e of this.enemies) {
          if (Math.hypot(pr.x - e.x, pr.y - e.y) < e.radius + 0.02) {
            e.hp -= 0.5 + 0.15 * (this.shipTier - 1);
            hit = true;
            reward += this.rw.hit;
            break;
          }
        }
      } else if (Math.hypot(pr.x - p.x, pr.y - p.y) < 0.04) {
        reward += this.applyPlayerHit(null, 0.2);
        hit = true;
      }
      if (!hit) nextProj.push(pr);
    }
    // A projectile hit happens inside this loop, so its mercy rule applies here.
    this.projectiles = p.lives < livesBefore ? this.withoutNearbyShots(nextProj) : nextProj;

    // Remove defeated enemies
    const aliveEnemies = [];
    for (const e of this.enemies) {
      if (e.hp <= 0) {
        this.kills += 1;
        this.score += 100;
        reward += this.rw.kill;
      } else {
        aliveEnemies.push(e);
      }
    }
    this.enemies = aliveEnemies;

    // Star & collectable prioritization (powerups > bonus_stars > basic stars)
    const remainingStars = [];
    for (const s of this.stars) {
      if (Math.hypot(p.x - s.x, p.y - s.y) < s.radius + 0.04) {
        this.starsCollected += 1;
        this.levelStars += s.quotaWeight ?? 1;
        this.score += Math.round(50 * (s.value ?? 1.0));
        if (s.kind === 'powerup') {
          p.shield = Math.min(1.0, p.shield + 0.35);
          p.ammo = Math.min(1.0, p.ammo + 0.35);
        }
        reward += this.rw.star * (s.value ?? 1.0);
      } else {
        remainingStars.push(s);
      }
    }
    this.stars = remainingStars;
    if (this.stars.length < 2) {
      this.spawnStars(3);
    }

    if (this.isCampaign && this.levelStars >= this.levelStarQuota) {
      this.level += 1;
      this.wave = this.level;
      this.levelStars = 0;
      this.levelStarQuota = 6 + 2 * (this.level - 1);
      reward += 3.0;
      this.enemies = [];
      this.projectiles = [];
      this.spawnWave(this.wave);
      this.spawnStars(4);
    } else if (this.enemies.length === 0) {
      this.wave += 1;
      reward += 2.0;
      this.spawnWave(this.wave);
    }

    // Fast ship-upgrade progression: earlier tier-ups earn higher speed-weighted bonuses
    while (this.shipTier < 5 && this.score >= this.nextUpgradeScore) {
      this.shipTier += 1;
      this.nextUpgradeScore += 250 * this.shipTier;
      const speedFactor = 1.0 + Math.max(0, 1.0 - this.stepCount / MAX_STEPS);
      reward += 1.5 * speedFactor;
    }

    const terminated = this.isCampaign ? p.lives <= 0 : p.hp <= 0;
    if (terminated) {
      reward -= 2.0;
    }
    const truncated = this.stepCount >= MAX_STEPS;

    const obs = this.buildObs();
    return {
      ...obs,
      reward,
      terminated,
      truncated,
      info: {
        score: this.score,
        wave: this.wave,
        shipTier: this.shipTier,
        kills: this.kills,
        stars: this.starsCollected,
        step: this.stepCount,
      },
    };
  }

  buildObs() {
    const p = this.player;
    const ego = [
      p.x,
      p.y,
      p.vx,
      p.vy,
      Math.cos(p.angle),
      Math.sin(p.angle),
      p.hp,
      p.shield,
      p.fireCd,
      p.dashCd,
      p.invuln,
      p.ammo,
      this.wave / 10,
      this.stepCount / MAX_STEPS,
      this.enemies.length / 16,
      this.stars.length / 8,
    ];

    const raw = [];
    for (const e of this.enemies) {
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      raw.push({
        dist: Math.hypot(dx, dy),
        vec: [dx, dy, e.vx, e.vy, 1, 0, e.hp, e.fireCd],
      });
    }
    for (const pr of this.projectiles) {
      if (pr.friendly) continue;
      const dx = pr.x - p.x;
      const dy = pr.y - p.y;
      raw.push({
        dist: Math.hypot(dx, dy),
        vec: [dx, dy, pr.vx, pr.vy, 0, 1, pr.ttl, 0],
      });
    }
    for (const s of this.stars) {
      const dx = s.x - p.x;
      const dy = s.y - p.y;
      raw.push({
        dist: Math.hypot(dx, dy),
        vec: [dx, dy, 0, 0, -1, 0, s.value ?? 1.0, s.radius],
      });
    }
    raw.sort((a, b) => a.dist - b.dist);

    const entities = [];
    const entity_mask = [];
    for (let i = 0; i < MAX_ENTITIES; i += 1) {
      if (i < raw.length) {
        entities.push(raw[i].vec);
        entity_mask.push(1.0);
      } else {
        entities.push([0, 0, 0, 0, 0, 0, 0, 0]);
        entity_mask.push(0.0);
      }
    }
    return { ego, entities, entity_mask };
  }
}

const sim = new HeadlessStarEaterSim();
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const msg = JSON.parse(trimmed);
    if (msg.cmd === 'reset') {
      const obs = sim.reset(Number(msg.seed ?? 42), String(msg.role ?? 'campaign'));
      process.stdout.write(`${JSON.stringify(obs)}\n`);
    } else if (msg.cmd === 'step') {
      const res = sim.step(msg.action ?? {});
      process.stdout.write(`${JSON.stringify(res)}\n`);
    } else {
      process.stdout.write(`${JSON.stringify({ error: `Unknown cmd: ${msg.cmd}` })}\n`);
    }
  } catch (err) {
    process.stdout.write(
      `${JSON.stringify({ error: err instanceof Error ? err.message : String(err) })}\n`
    );
  }
});
