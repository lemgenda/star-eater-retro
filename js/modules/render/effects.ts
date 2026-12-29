/**
 * Presentation-only particles, shock rings, score popups, camera shake and
 * boss wrecks. Nothing here feeds back into the simulation.
 */
import type { BossId, CollectableKind } from '../config/schemas.ts';
import type { EventBus } from '../core/event-bus.ts';
import type { DrawnWeapons } from '../../../shared/weapon-loadout.ts';
import type { Vec2 } from '../core/vec2.ts';
import type { GameEvents } from '../world/events.ts';
import { COLLECTABLE_COLORS } from './collectable-painter.ts';
import { artTurn, hitSize, projectileArt, type ProjectileArt } from './futuristic-projectile-art.ts';
import { playerShotArt, SHOT_BODY } from './player-fire-art.ts';
import { wingmanColour } from './wingman-look.ts';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  readonly max: number;
  readonly color: string;
  readonly size: number;
}

export interface Popup {
  x: number;
  y: number;
  readonly text: string;
  life: number;
}

/** An expanding shock ring from `from` to `to` px over its life. */
export interface ShockRing {
  readonly x: number;
  readonly y: number;
  readonly from: number;
  readonly to: number;
  readonly color: string;
  readonly width: number;
  life: number;
  readonly max: number;
}

/** A pickup the clear's sweep collected, flying from where it lay to the ship. */
export interface Flyer {
  readonly from: Vec2;
  readonly color: string;
  life: number;
  readonly max: number;
}

/** Seconds a swept pickup takes to reach the ship. */
export const FLY_TIME = 0.45;

/** A defeated boss tumbling apart before the final blast. */
export interface Wreck {
  readonly boss: BossId;
  readonly x: number;
  readonly y: number;
  readonly size: number;
  age: number;
  readonly duration: number;
}

/** An explosion, or the hit of a projectile with prepared art. */
export type BlastKind = 'fire' | 'plasma' | ProjectileArt;

/** An explosion for the styles that have prepared art for it (`blast-presenter.ts`). */
export interface Blast {
  readonly kind: BlastKind;
  readonly x: number;
  readonly y: number;
  /** Width and height in arena units. */
  readonly size: number;
  /** Turn of the art, in radians. */
  readonly angle: number;
  life: number;
  readonly max: number;
}

/** One burst of particles as a whole, for the style that shows it as a single shape (`modern-effect-views.ts`). */
export interface Spray {
  readonly x: number;
  readonly y: number;
  readonly color: string;
  /** Particles of the burst, before Reduce motion thins them. */
  readonly count: number;
  /** Arena units the fastest particles travel. */
  readonly reach: number;
  readonly angle: number;
  life: number;
  readonly max: number;
}

interface Scheduled {
  delay: number;
  readonly run: () => void;
}

const BLAST_COLORS = ['#fff6c8', '#ffd23f', '#ff8a1f', '#d6332a'] as const;
/** Seconds a wreck tumbles before the final blast. */
export const WRECK_TIME = 1.8;
const DEBRIS_EVERY = 0.14;
/** Width of an enemy's explosion, about the reach of its particles, and its seconds on screen. */
const KILL_BLAST = { size: 120, time: 0.5 } as const;
/** Seconds a spray is on screen, about the life of its particles. */
const SPRAY_TIME = 0.5;
/** Seconds the four hit frames of a projectile take. */
const HIT_TIME = 0.32;

/**
 * Caps on live effects (Stage 12): past a cap the oldest give way, so a
 * busy screen never grows the per-frame work without bound.
 */
export const EFFECT_CAPS = { particles: 600, rings: 48, popups: 32, blasts: 32, sprays: 32 } as const;

/** Drop the oldest entries so `list` keeps room for `adding` more within `cap`. */
function makeRoom(list: unknown[], adding: number, cap: number): void {
  const over = list.length + adding - cap;
  if (over > 0) list.splice(0, Math.min(over, list.length));
}

export class Effects {
  readonly particles: Particle[] = [];
  readonly popups: Popup[] = [];
  readonly rings: ShockRing[] = [];
  readonly wrecks: Wreck[] = [];
  readonly flyers: Flyer[] = [];
  readonly blasts: Blast[] = [];
  readonly sprays: Spray[] = [];
  readonly #queue: Scheduled[] = [];
  shake = 0;
  hitTint = 0;
  /** White impact flash, 0 to 1; fired at most once per boss defeat. */
  flash = 0;
  reducedMotion = false;

  burst(at: Vec2, color: string, count: number, speed: number, size = 4): void {
    const n = Math.min(EFFECT_CAPS.particles, Math.max(1, Math.round(this.reducedMotion ? count / 4 : count)));
    makeRoom(this.particles, n, EFFECT_CAPS.particles);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.6);
      const life = 0.3 + Math.random() * 0.4;
      this.particles.push({ x: at.x, y: at.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, color, size });
    }
    makeRoom(this.sprays, 1, EFFECT_CAPS.sprays);
    this.sprays.push({ x: at.x, y: at.y, color, count, reach: speed * SPRAY_TIME, angle: Math.random() * Math.PI * 2, life: SPRAY_TIME, max: SPRAY_TIME });
  }

  ring(at: Vec2, color: string, from: number, to: number, duration: number, width = 4): void {
    makeRoom(this.rings, 1, EFFECT_CAPS.rings);
    this.rings.push({ x: at.x, y: at.y, from, to, color, width, life: duration, max: duration });
  }

  blast(at: Vec2, kind: BlastKind, size: number, duration: number, angle = 0): void {
    makeRoom(this.blasts, 1, EFFECT_CAPS.blasts);
    this.blasts.push({ kind, x: at.x, y: at.y, size, angle, life: duration, max: duration });
  }

  popup(at: Vec2, text: string): void {
    makeRoom(this.popups, 1, EFFECT_CAPS.popups);
    this.popups.push({ x: at.x, y: at.y, text, life: 0.8 });
  }

  after(delay: number, run: () => void): void {
    this.#queue.push({ delay, run });
  }

  /** Blue Star pickup: a double shock ring and a bright spray. */
  starPowerBurst(at: Vec2): void {
    this.ring(at, '#7fd4ff', 10, 140, 0.5, 6);
    this.ring(at, '#1e90ff', 10, 220, 0.8, 3);
    this.burst(at, '#bfe8ff', 26, 260, 5);
  }

  /** Boss defeat: tumbling wreck, a chain of blasts, then one big explosion. */
  bossDeath(boss: BossId, at: Vec2, size: number): void {
    this.wrecks.push({ boss, x: at.x, y: at.y, size, age: 0, duration: WRECK_TIME });
    for (let t = 0; t < WRECK_TIME; t += DEBRIS_EVERY) {
      this.after(t, () => {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * size * 0.5;
        const spot = { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r };
        const color = BLAST_COLORS[Math.floor(Math.random() * BLAST_COLORS.length)] ?? '#ffd23f';
        this.burst(spot, color, 10, 160, 5);
        this.blast(spot, 'fire', size * 0.7, 0.45);
        this.ring(spot, color, 4, size * 0.35, 0.35, 3);
        this.shake = Math.max(this.shake, 0.25);
      });
    }
    this.after(WRECK_TIME, () => {
      this.flash = 1;
      this.blast(at, 'fire', size * 3, 0.9);
      this.shake = 1;
      this.ring(at, '#ffffff', size * 0.2, size * 2.6, 0.7, 10);
      this.ring(at, '#ff8a1f', size * 0.1, size * 1.8, 1.0, 6);
      for (const color of BLAST_COLORS) this.burst(at, color, 30, 420, 6);
    });
  }

  /**
   * A pickup the sweep collected flies to the ship and bursts there; with
   * Reduce motion it bursts at the ship at once.
   */
  #sweptPickup(kind: CollectableKind, from: Vec2, score: number, playerPos: () => Vec2): void {
    const color = COLLECTABLE_COLORS[kind];
    const arrive = (): void => {
      const at = playerPos();
      this.burst(at, color, 8, 110);
      if (score > 0) this.popup(at, `+${score}`);
    };
    if (this.reducedMotion) {
      arrive();
      return;
    }
    this.flyers.push({ from: { ...from }, color, life: FLY_TIME, max: FLY_TIME });
    this.after(FLY_TIME, arrive);
  }

  update(dt: number): void {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    for (const p of this.popups) {
      p.y -= 40 * dt;
      p.life -= dt;
    }
    for (const r of this.rings) r.life -= dt;
    for (const f of this.flyers) f.life -= dt;
    for (const b of this.blasts) b.life -= dt;
    for (const s of this.sprays) s.life -= dt;
    for (const w of this.wrecks) w.age += dt;
    for (const job of this.#queue) job.delay -= dt;
    const due = this.#queue.filter((j) => j.delay <= 0);
    if (due.length > 0) {
      const left = this.#queue.filter((j) => j.delay > 0);
      this.#queue.length = 0;
      this.#queue.push(...left);
      for (const job of due) job.run();
    }
    const alive = (list: { life: number }[]): void => {
      let w = 0;
      for (const item of list) if (item.life > 0) list[w++] = item;
      list.length = w;
    };
    alive(this.particles);
    alive(this.popups);
    alive(this.rings);
    alive(this.flyers);
    alive(this.blasts);
    alive(this.sprays);
    const wrecks = this.wrecks.filter((w) => w.age < w.duration);
    this.wrecks.length = 0;
    this.wrecks.push(...wrecks);
    this.shake = Math.max(0, this.shake - dt);
    this.hitTint = Math.max(0, this.hitTint - dt);
    this.flash = Math.max(0, this.flash - dt * 2.5);
  }

  /** `weapons` reads what the player's weapons show now, for muzzle sparks and shot hits. */
  connect(events: EventBus<GameEvents>, playerPos: () => Vec2, weapons?: () => DrawnWeapons): () => void {
    const offs = [
      events.on('collectable:collected', (e) => {
        if (e.swept) {
          this.#sweptPickup(e.kind, e.pos, e.score, playerPos);
          return;
        }
        this.burst(e.pos, COLLECTABLE_COLORS[e.kind], 12, 140);
        if (e.kind === 'blueStar') this.starPowerBurst(e.pos);
        if (e.kind === 'purpleStar') this.ring(e.pos, '#ffffff', 4, 60, 0.3, 6);
        if (e.score > 0) this.popup(e.pos, `+${e.score}`);
      }),
      events.on('weapon:fired', (e) => {
        const now = weapons?.();
        this.burst(e.pos, e.weapon === 'noseBeam' ? (now?.beams[0].colour ?? '#ff4fd8') : (now?.blaster.colour ?? '#ffd23f'), 3, 90, 2);
      }),
      events.on('shot:hit', (e) => {
        if (weapons === undefined) return;
        const art = playerShotArt(weapons().blaster.effect);
        this.blast(e.pos, art, hitSize(art, SHOT_BODY), HIT_TIME, artTurn(e.heading));
      }),
      events.on('mastery:badge', (e) => {
        const at = playerPos();
        this.ring(at, '#ffd23f', 10, 90, 0.6, 5);
        this.popup({ x: at.x, y: at.y - 30 }, e.badge);
      }),
      events.on('collectable:refused', (e) => {
        this.burst(e.pos, '#8a8fa3', 6, 70, 3);
      }),
      events.on('shot:deflected', (e) => {
        this.burst(e.pos, '#cfe8ff', 5, 120, 2);
      }),
      events.on('projectile:hit', (e) => {
        const art = projectileArt(e);
        if (art !== undefined) this.blast(e.pos, art, hitSize(art, e.radius), HIT_TIME, artTurn(e.heading));
      }),
      events.on('enemy:killed', (e) => {
        const purple = e.cause === 'purpleStar';
        this.burst(e.pos, purple ? '#e0aaff' : '#ff8844', 18, 180);
        this.blast(e.pos, purple ? 'plasma' : 'fire', KILL_BLAST.size, KILL_BLAST.time);
        // What a wingman destroys pays nothing.
        if (e.points > 0) this.popup(e.pos, `+${e.points}`);
      }),
      events.on('wingman:fired', (e) => {
        this.burst(e.pos, wingmanColour(e.role), 2, 80, 2);
      }),
      events.on('wingman:pulse', (e) => {
        this.ring(e.pos, wingmanColour(e.role), 8, e.radius, 0.45, 6);
      }),
      events.on('wingman:destroyed', (e) => {
        this.burst(e.pos, wingmanColour(e.role), 18, 180);
        this.blast(e.pos, 'fire', KILL_BLAST.size, KILL_BLAST.time);
      }),
      events.on('player:hit', () => {
        this.shake = 0.3;
        this.hitTint = 1;
        this.burst(playerPos(), '#ff3355', 16, 160);
      }),
      events.on('boss:phase', () => {
        this.shake = 0.5;
      }),
      events.on('boss:defeated', (e) => {
        this.bossDeath(e.boss, e.pos, e.size);
      }),
      events.on('enemy:spawning', (e) => {
        this.burst(e.pos, '#8888ff', 8, 60);
      }),
    ];
    return () => {
      for (const off of offs) off();
    };
  }

  clear(): void {
    this.particles.length = 0;
    this.popups.length = 0;
    this.rings.length = 0;
    this.wrecks.length = 0;
    this.flyers.length = 0;
    this.blasts.length = 0;
    this.sprays.length = 0;
    this.#queue.length = 0;
    this.shake = 0;
    this.hitTint = 0;
    this.flash = 0;
  }
}
