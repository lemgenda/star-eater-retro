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
import { drawBeamSegment, drawPlayerShot } from './ship-module-painter.ts';
import type { SpriteCache } from './sprite-cache.ts';

const FUTURISTIC_BEAM_FILES = import.meta.glob<string>(
  '../../../assets/images/styles/futuristic/ships/vfx/beams/vfx_beam_alien.webp',
  { query: '?url', import: 'default', eager: true },
);
const futuristicBeamUrl = Object.values(FUTURISTIC_BEAM_FILES)[0];
let futuristicBeamImage: HTMLImageElement | null = null;

function futuristicBeamSprite(): HTMLImageElement | null {
  if (futuristicBeamUrl === undefined) return null;
  futuristicBeamImage ??= new Image();
  if (futuristicBeamImage.src === '') {
    futuristicBeamImage.decoding = 'async';
    futuristicBeamImage.src = futuristicBeamUrl;
  }
  return futuristicBeamImage.complete && futuristicBeamImage.naturalWidth === 256 && futuristicBeamImage.naturalHeight === 1280
    ? futuristicBeamImage
    : null;
}

/** Draw one of the ten vertically stacked, horizontally tileable beam-width strips. */
function drawFuturisticBeam(
  ctx: CanvasRenderingContext2D,
  segment: ReturnType<typeof beamSegments>[number],
  widthTrack: { readonly start: number; readonly best: number },
): boolean {
  const sprite = futuristicBeamSprite();
  if (sprite === null) return false;
  const length = Math.hypot(segment.to.x - segment.from.x, segment.to.y - segment.from.y);
  if (length <= 0 || segment.width <= 0) return true;
  const progress = widthTrack.best > widthTrack.start
    ? (segment.width - widthTrack.start) / (widthTrack.best - widthTrack.start)
    : 0;
  const row = Math.max(0, Math.min(9, Math.round(progress * 9)));
  const scale = segment.width / 128;
  const tileLength = 256 * scale;
  const count = Math.ceil(length / tileLength);
  const angle = Math.atan2(segment.to.y - segment.from.y, segment.to.x - segment.from.x);
  ctx.save();
  ctx.translate(segment.from.x, segment.from.y);
  ctx.rotate(angle);
  ctx.globalAlpha *= segment.opacity ?? 1;
  ctx.globalCompositeOperation = 'lighter';
  for (let tile = 0; tile < count; tile++) {
    const remaining = length - tile * tileLength;
    const fraction = Math.min(1, remaining / tileLength);
    ctx.drawImage(
      sprite,
      0, row * 128, 256 * fraction, 128,
      tile * tileLength, -segment.width / 2, tileLength * fraction, segment.width,
    );
  }
  ctx.restore();
  return true;
}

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

/** StarBlaster shots use the shared game/sandbox style painter. */
function playerShots(ctx: CanvasRenderingContext2D, world: World, tint: string | null, sprites: SpriteCache): void {
  const style = sprites.style;
  for (const shot of world.playerShots) {
    if (shot.dead) continue;
    if (style === 'futuristic') {
      const size = Math.max(8, world.config.rules.player.size * 0.28);
      const sprite = sprites.get('projectile-player-blaster', '#ffffff', size);
      if (sprite !== null) {
        // Futuristic projectile art is authored pointing down (+y); rotate it to the live flight vector.
        ctx.save();
        ctx.translate(shot.pos.x, shot.pos.y);
        ctx.rotate(Math.atan2(shot.vel.y, shot.vel.x) - Math.PI / 2);
        ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
        ctx.restore();
        continue;
      }
    }
    drawPlayerShot(ctx, shot, tint, style, world.config.rules.player.size);
  }
}

/** Nose Beam and Dual Laser wing beams share the same style-specific treatment. */
function noseBeam(ctx: CanvasRenderingContext2D, world: World, tint: string | null, style: SpriteCache['style'], reducedMotion: boolean): void {
  const widthTrack = world.config.arsenal.noseBeam.stats.width;
  for (const segment of beamSegments(world, reducedMotion)) {
    if (style !== 'futuristic' || !drawFuturisticBeam(ctx, segment, widthTrack)) {
      drawBeamSegment(ctx, segment, tint, style);
    }
  }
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
    playerShots(f.ctx, world, decal, this.#sprites);
    noseBeam(f.ctx, world, decal, this.#sprites.style, f.reducedMotion);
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
