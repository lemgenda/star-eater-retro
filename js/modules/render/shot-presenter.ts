/**
 * Everything fired: enemy projectiles, StarBlaster tracers, the Nose Beam
 * and Dual Laser, and Star Power's purple shock waves.
 */
import { beamSegments } from '../weapons/nose-beam.ts';
import { dot, type Frame, type Presenter } from './presenter.ts';
import type { SpriteCache } from './sprite-cache.ts';

const PROJECTILE_COLORS = {
  burst: '#ff6b6b',
  meteor: '#ff9f43',
  bigMeteor: '#ff7f11',
  skull: '#e0e0e0',
  missile: '#ff4d6d',
} as const;

const PROJECTILE_SPRITES: Readonly<Record<keyof typeof PROJECTILE_COLORS, string | null>> = {
  burst: 'projectile-burst',
  meteor: 'projectile-meteor',
  bigMeteor: 'projectile-big-meteor',
  skull: null,
  missile: null,
};

export class ShotPresenter implements Presenter {
  readonly #sprites: SpriteCache;

  constructor(sprites: SpriteCache) {
    this.#sprites = sprites;
  }

  draw(f: Frame): void {
    this.#projectiles(f);
    this.#playerShots(f);
    this.#noseBeam(f);
    this.#purpleWaves(f);
  }

  reset(): void {
    // Shots keep no per-entity memory.
  }

  #projectiles(f: Frame): void {
    for (const pr of f.world.projectiles) {
      if (pr.dead) continue;
      const p = f.at(pr);
      const color = PROJECTILE_COLORS[pr.kind];
      const name = PROJECTILE_SPRITES[pr.kind];
      const sprite = name === null ? null : this.#sprites.get(name, color, pr.radius * 2.4);
      if (sprite !== null) f.ctx.drawImage(sprite, p.x - pr.radius * 1.2, p.y - pr.radius * 1.2, pr.radius * 2.4, pr.radius * 2.4);
      else {
        dot(f.ctx, p, pr.radius, color);
        dot(f.ctx, p, pr.radius * 0.4, '#ffffff');
      }
    }
  }

  /** StarBlaster shots: short orange tracers with a hot white core. */
  #playerShots(f: Frame): void {
    const ctx = f.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const shot of f.world.playerShots) {
      if (shot.dead) continue;
      const speed = Math.hypot(shot.vel.x, shot.vel.y) || 1;
      const tail = { x: shot.pos.x - (shot.vel.x / speed) * 14, y: shot.pos.y - (shot.vel.y / speed) * 14 };
      ctx.strokeStyle = 'rgba(255, 159, 28, 0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(shot.pos.x, shot.pos.y);
      ctx.stroke();
      ctx.strokeStyle = '#fff6c8';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Nose Beam and Dual Laser wing beams: a steady magenta glow with a white core, never flashing. */
  #noseBeam(f: Frame): void {
    const segments = beamSegments(f.world);
    if (segments.length === 0) return;
    const ctx = f.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const s of segments) {
      ctx.beginPath();
      ctx.moveTo(s.from.x, s.from.y);
      ctx.lineTo(s.to.x, s.to.y);
      ctx.strokeStyle = 'rgba(255, 79, 216, 0.45)';
      ctx.lineWidth = s.width + 8;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 79, 216, 0.9)';
      ctx.lineWidth = s.width;
      ctx.stroke();
      ctx.strokeStyle = '#fff0fb';
      ctx.lineWidth = Math.max(2, s.width / 3);
      ctx.stroke();
    }
    ctx.restore();
  }

  #purpleWaves(f: Frame): void {
    const ctx = f.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const wave of f.world.purpleWaves) {
      const { x, y } = wave.origin;
      const r = wave.radius;
      const fade = 1 - r / wave.maxRadius;
      const inner = Math.max(0, r - 70);
      const g = ctx.createRadialGradient(x, y, inner, x, y, r + 4);
      g.addColorStop(0, 'rgba(199, 125, 255, 0)');
      g.addColorStop(0.75, `rgba(199, 125, 255, ${0.35 + 0.3 * fade})`);
      g.addColorStop(0.95, `rgba(255, 235, 255, ${0.8 * (0.4 + 0.6 * fade)})`);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 + 0.5 * fade})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
