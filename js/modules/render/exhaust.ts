/**
 * Thruster flame: presentation-only particles with their own physics. Each
 * particle leaves the nozzle with the ship's velocity plus an exhaust kick
 * against the nose, then slows through drag and falls with gravity, so the
 * plume trails and bends behind turns. Colour runs white, yellow, orange,
 * red as the particle cools.
 */
import type { Vec2 } from '../core/vec2.ts';

export interface FlameParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  readonly max: number;
  readonly size: number;
}

export interface ExhaustSource {
  readonly pos: Vec2;
  readonly vel: Vec2;
  readonly facing: number;
  readonly thrust: number;
  /** Distance from the ship's centre to the nozzle. */
  readonly nozzle: number;
  readonly gravity: Vec2;
}

const RATE = 160;
const IGNITION_PUFF = 14;
const KICK_MIN = 180;
const KICK_MAX = 360;
const SPREAD = 0.32;
const DRAG = 2.6;
const MAX_PARTICLES = 400;

/** Flame colour for a particle at `heat` (1 fresh, 0 spent). */
export function flameColor(heat: number): string {
  if (heat > 0.8) return '#fff6c8';
  if (heat > 0.55) return '#ffd23f';
  if (heat > 0.3) return '#ff8a1f';
  return '#d6332a';
}

export class Exhaust {
  readonly particles: FlameParticle[] = [];
  reducedMotion = false;
  /** Share of the sparks to make, 0 to 1. */
  density = 1;
  #carry = 0;
  #lastThrust = 0;

  #emit(src: ExhaustSource, count: number, boost: number): void {
    const back = src.facing + Math.PI;
    const nx = src.pos.x + Math.cos(back) * src.nozzle;
    const ny = src.pos.y + Math.sin(back) * src.nozzle;
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i++) {
      const a = back + (Math.random() * 2 - 1) * SPREAD * boost;
      const kick = (KICK_MIN + Math.random() * (KICK_MAX - KICK_MIN)) * (0.5 + 0.5 * src.thrust);
      const life = 0.22 + Math.random() * 0.25;
      this.particles.push({
        x: nx,
        y: ny,
        vx: src.vel.x + Math.cos(a) * kick,
        vy: src.vel.y + Math.sin(a) * kick,
        life,
        max: life,
        size: 3 + Math.random() * 3 * src.thrust,
      });
    }
  }

  /** Emit for this frame and advance every particle by `dt`. */
  update(src: ExhaustSource | null, dt: number): void {
    const thrust = src?.thrust ?? 0;
    if (src !== null && thrust > 0) {
      const scale = (this.reducedMotion ? 0.25 : 1) * this.density;
      if (this.#lastThrust === 0) this.#emit(src, Math.round(IGNITION_PUFF * scale), 2);
      this.#carry += RATE * thrust * scale * dt;
      const whole = Math.floor(this.#carry);
      this.#carry -= whole;
      this.#emit(src, whole, 1);
    } else {
      this.#carry = 0;
    }
    this.#lastThrust = thrust;
    const keep = Math.max(0, 1 - DRAG * dt);
    const gx = (src?.gravity.x ?? 0) * dt;
    const gy = (src?.gravity.y ?? 0) * dt;
    let w = 0;
    for (const p of this.particles) {
      p.vx = p.vx * keep + gx;
      p.vy = p.vy * keep + gy;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life > 0) this.particles[w++] = p;
    }
    this.particles.length = w;
  }

  clear(): void {
    this.particles.length = 0;
    this.#carry = 0;
    this.#lastThrust = 0;
  }
}
