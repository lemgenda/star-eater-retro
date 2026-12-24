/**
 * The boss layer: bosses, the wrecks of defeated bosses and, over them, the
 * Cosmic Horror's eyes. In Modern the glow and the transition ring belong to
 * the SVG layer (`modern-effects-layer.ts`), and the bosses and wrecks to
 * `modern-object-layer.ts` once its art is there.
 */
import { bossDef } from '../config/game-config.ts';
import { turnToward, wrapAngle } from '../core/math.ts';
import type { Vec2 } from '../core/vec2.ts';
import type { BossState, EntityId, World } from '../world/types.ts';
import type { Effects, Wreck } from './effects.ts';
import { drawBossEye, drawBossSpiral } from './futuristic-boss-art.ts';
import { dot, type DrawFrame, type Presenter } from './presenter.ts';
import { withAlpha } from './ship-module-painter.ts';
import type { SpriteCache } from './sprite-cache.ts';

/** Radians per second a boss's facing can turn toward its motion. */
const BOSS_TURN_RATE = 4;
/** The Cosmic Horror cycles through the four enemy colour families. */
const HORROR_COLORS = ['#20b2aa', '#c0c0c0', '#1e90ff', '#ff69b4'];

/** Starlight behind the dark Futuristic boss art; neutral, so it suits every boss and is no signal. */
const BACKLIGHT = '#8fa8d8';

/** A soft light behind a boss, so its outline stands out from space. */
function backlight(ctx: CanvasRenderingContext2D, b: BossState, p: Vec2): void {
  const r = b.def.size * 0.75;
  const g = ctx.createRadialGradient(p.x, p.y, b.def.size * 0.15, p.x, p.y, r);
  g.addColorStop(0, withAlpha(BACKLIGHT, 0.45));
  g.addColorStop(0.5, withAlpha(BACKLIGHT, 0.18));
  g.addColorStop(1, withAlpha(BACKLIGHT, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Where a boss is drawn: during its intro it swoops in from above the arena. */
export function bossDrawPos(world: World, b: BossState, p: Vec2, reducedMotion: boolean): Vec2 {
  if (world.flow.phase !== 'bossIntro' || reducedMotion) return p;
  const total = world.config.rules.levelFlow.bossIntro;
  const t = Math.min(1, Math.max(0, 1 - world.flow.timer / total));
  const e = 1 - (1 - t) ** 3;
  const startY = -b.def.size;
  return { x: p.x + Math.sin(t * Math.PI) * 60, y: startY + (p.y - startY) * e };
}

/** How a wreck tumbles now: it shrinks, shakes, turns ever faster and flashes white. */
export function wreckPose(w: Wreck, color: string, reducedMotion: boolean): { at: Vec2; size: number; angle: number; color: string; opacity: number } {
  const t = w.age / w.duration;
  return {
    at: { x: w.x + (reducedMotion ? 0 : (Math.random() - 0.5) * 6 * t), y: w.y },
    size: w.size * (1 - 0.6 * t * t),
    angle: reducedMotion ? 0 : w.age * w.age * 4,
    color: Math.floor(w.age * 5) % 2 === 0 ? '#ffffff' : color,
    opacity: 1 - t * 0.5,
  };
}

/** The colour of a boss now. */
export const bossColour = (b: BossState, time: number): string =>
  b.def.id === 'cosmicHorror' ? (HORROR_COLORS[Math.floor(time / 2) % HORROR_COLORS.length] ?? b.def.color) : b.def.color;

/**
 * Smoothed facing from on-screen motion. A boss sprite faces down the
 * screen (toward the player) at rest, so its bottom edge leads.
 */
export class HeadingTracker {
  readonly #headings = new Map<EntityId, { heading: number; last: Vec2 }>();

  clear(): void {
    this.#headings.clear();
  }

  /** The turn of the boss's picture, now that it is drawn at `p`. */
  turn(id: EntityId, p: Vec2, dt: number): number {
    const entry = this.#headings.get(id);
    if (entry === undefined) {
      this.#headings.set(id, { heading: Math.PI / 2, last: { ...p } });
      return 0;
    }
    const dx = p.x - entry.last.x;
    const dy = p.y - entry.last.y;
    if (dt > 0 && Math.hypot(dx, dy) / dt > 12) {
      entry.heading = wrapAngle(turnToward(entry.heading, Math.atan2(dy, dx), BOSS_TURN_RATE * dt));
    }
    entry.last = { ...p };
    return entry.heading - Math.PI / 2;
  }
}

export class BossPresenter implements Presenter {
  readonly #sprites: SpriteCache;
  readonly #effects: Effects;
  readonly #inPage: () => boolean;
  readonly #headings = new HeadingTracker();

  /** `inPage`: Modern shows the bosses as page elements (`modern-object-layer.ts`). */
  constructor(sprites: SpriteCache, effects: Effects, inPage: () => boolean = () => false) {
    this.#sprites = sprites;
    this.#effects = effects;
    this.#inPage = inPage;
  }

  draw(f: DrawFrame, world: World): void {
    this.#bosses(f, world);
    if (!this.#inPage()) this.#wrecks(f, world);
  }

  #bosses(f: DrawFrame, world: World): void {
    const ctx = f.ctx;
    const canvasEffects = this.#sprites.style !== 'modern';
    if (world.bosses.length === 0) this.#headings.clear();
    const inPage = this.#inPage();
    for (const b of world.bosses) {
      if (b.dead || inPage) continue;
      const p = bossDrawPos(world, b, f.at(b), f.reducedMotion);
      const angle = f.reducedMotion ? 0 : this.#headings.turn(b.id, p, f.dt);
      if (this.#sprites.style === 'futuristic') drawBossSpiral(f, this.#sprites, b, p);
      ctx.save();
      if (b.move.fade > 0) ctx.globalAlpha = 0.35;
      if (this.#sprites.style === 'futuristic') backlight(ctx, b, p);
      if (canvasEffects && b.vulnerable > 0) {
        const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, b.def.size * 0.7);
        g.addColorStop(0, 'rgba(255,255,180,0.9)');
        g.addColorStop(1, 'rgba(255,255,180,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, b.def.size * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      const color = bossColour(b, f.time);
      const sprite = this.#sprites.get(b.def.sprite, color, b.def.size);
      ctx.translate(p.x, p.y);
      ctx.rotate(angle);
      if (sprite !== null) ctx.drawImage(sprite, -b.def.size / 2, -b.def.size / 2, b.def.size, b.def.size);
      else dot(ctx, { x: 0, y: 0 }, b.def.size / 2, color);
      ctx.rotate(-angle);
      if (canvasEffects && b.transition > 0) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, b.def.size * 0.6, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  #wrecks(f: DrawFrame, world: World): void {
    const ctx = f.ctx;
    for (const w of this.#effects.wrecks) {
      const def = bossDef(world.config, w.boss);
      const pose = wreckPose(w, def.color, f.reducedMotion);
      const sprite = this.#sprites.get(def.sprite, pose.color, pose.size);
      ctx.save();
      ctx.translate(pose.at.x, pose.at.y);
      ctx.rotate(pose.angle);
      ctx.globalAlpha = pose.opacity;
      if (sprite !== null) ctx.drawImage(sprite, -pose.size / 2, -pose.size / 2, pose.size, pose.size);
      else dot(ctx, { x: 0, y: 0 }, pose.size / 2, def.color);
      ctx.restore();
    }
  }
}

/** The eyes of the Cosmic Horror, over the boss itself. */
export class EyePresenter implements Presenter {
  readonly #sprites: SpriteCache;
  readonly #inPage: () => boolean;

  constructor(sprites: SpriteCache, inPage: () => boolean = () => false) {
    this.#sprites = sprites;
    this.#inPage = inPage;
  }

  draw(f: DrawFrame, world: World): void {
    if (this.#inPage()) return;
    for (const eye of world.eyes) {
      if (eye.dead || (this.#sprites.style === 'futuristic' && drawBossEye(f.ctx, this.#sprites, eye.pos))) continue;
      dot(f.ctx, eye.pos, 16, '#ffffff');
      dot(f.ctx, eye.pos, 7, '#c77dff');
    }
  }
}
