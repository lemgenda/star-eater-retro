/**
 * The fire layer: enemy projectiles, StarBlaster shots, the Nose Beam and
 * the Purple Star wave. Player shots and beams glow in the decal colour
 * (today's orange and magenta without one) and always keep their shape
 * and light core (D-15).
 */
import type { ShipLook } from '../accounts/ship-look.ts';
import { beamSegments } from '../weapons/nose-beam.ts';
import type { World } from '../world/types.ts';
import { dot, type DrawFrame, type Presenter } from './presenter.ts';
import { BEAM_CORE, SHOT_CORE, weaponGlow, withAlpha } from './ship-module-painter.ts';
import type { SpriteCache } from './sprite-cache.ts';

/** Enemy projectile colours: each must stay brighter than any background detail (spec 20.1). */
export const PROJECTILE_COLORS = {
  burst: '#ff6b6b',
  meteor: '#ff9f43',
  bigMeteor: '#ff7f11',
  skull: '#e0e0e0',
  missile: '#ff4d6d',
} as const;

const PROJECTILE_SPRITES = {
  burst: 'projectile-burst',
  meteor: 'projectile-meteor',
  bigMeteor: 'projectile-big-meteor',
  skull: null,
  missile: null,
} as const;

/** StarBlaster shots: short tracers with a hot light core. */
function playerShots(ctx: CanvasRenderingContext2D, world: World, glow: string, style: SpriteCache['style']): void {
  ctx.save();
  ctx.globalCompositeOperation = style === 'retro' ? 'source-over' : 'lighter';
  ctx.lineCap = style === 'retro' ? 'butt' : 'round';
  for (const shot of world.playerShots) {
    if (shot.dead) continue;
    if (style === 'retro') {
      const px = Math.max(2, Math.round(world.config.rules.player.size / 12));
      ctx.fillStyle = glow;
      ctx.fillRect(Math.round(shot.pos.x / 2) * 2 - px / 2, Math.round(shot.pos.y / 2) * 2 - px / 2, px, px);
      continue;
    }
    const speed = Math.hypot(shot.vel.x, shot.vel.y) || 1;
    const tail = { x: shot.pos.x - (shot.vel.x / speed) * 14, y: shot.pos.y - (shot.vel.y / speed) * 14 };
    ctx.strokeStyle = withAlpha(glow, 0.85);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(tail.x, tail.y);
    ctx.lineTo(shot.pos.x, shot.pos.y);
    ctx.stroke();
    ctx.strokeStyle = SHOT_CORE;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

/** Nose Beam and Dual Laser wing beams: a steady glow with a light core, never flashing. */
function noseBeam(ctx: CanvasRenderingContext2D, world: World, glow: string, style: SpriteCache['style']): void {
  const segments = beamSegments(world);
  if (segments.length === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = style === 'retro' ? 'source-over' : 'lighter';
  ctx.lineCap = style === 'retro' ? 'butt' : 'round';
  for (const s of segments) {
    ctx.beginPath();
    ctx.moveTo(s.from.x, s.from.y);
    ctx.lineTo(s.to.x, s.to.y);
    if (style === 'retro') {
      ctx.strokeStyle = glow;
      ctx.lineWidth = Math.max(2, Math.round(s.width / 2) * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = withAlpha(glow, 0.45);
      ctx.lineWidth = s.width + 8;
      ctx.stroke();
      ctx.strokeStyle = withAlpha(glow, 0.9);
      ctx.lineWidth = s.width;
      ctx.stroke();
      ctx.strokeStyle = BEAM_CORE;
      ctx.lineWidth = Math.max(2, s.width / 3);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function purpleWaves(ctx: CanvasRenderingContext2D, world: World): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const wave of world.purpleWaves) {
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

export class FirePresenter implements Presenter {
  readonly #sprites: SpriteCache;
  readonly #look: () => ShipLook;

  /** `look` reads the ship colours each frame, so a profile change shows at once. */
  constructor(sprites: SpriteCache, look: () => ShipLook) {
    this.#sprites = sprites;
    this.#look = look;
  }

  draw(f: DrawFrame, world: World): void {
    const decal = this.#look().decal;
    this.#projectiles(f, world);
    playerShots(f.ctx, world, weaponGlow(decal, 'blaster'), this.#sprites.style);
    noseBeam(f.ctx, world, weaponGlow(decal, 'beam'), this.#sprites.style);
    purpleWaves(f.ctx, world);
  }

  #projectiles(f: DrawFrame, world: World): void {
    for (const pr of world.projectiles) {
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
}
