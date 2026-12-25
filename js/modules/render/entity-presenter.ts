/**
 * The entity layer: collectables and regular enemies. Enemy colour is
 * gameplay information (spec 9); variants also carry pips, a non-colour
 * cue (spec 9.1).
 */
import type { EnemyState, World } from '../world/types.ts';
import { CollectablePainter, isBlinkedOut } from './collectable-painter.ts';
import { drawSummonPod } from './futuristic-boss-art.ts';
import { dot, type DrawFrame, type Presenter, TELEGRAPH } from './presenter.ts';
import type { SpriteCache } from './sprite-cache.ts';

/**
 * Base enemy art points along +x. Futuristic top-down avatar art points
 * toward the bottom of the frame, so its zero-heading basis is +y.
 */
export function enemySpriteRotation(heading: number, style: SpriteCache['style']): number {
  return style === 'futuristic' ? heading - Math.PI / 2 : heading;
}

/** An enemy's colour now: its own, or ice while it is frozen. */
export const enemyColour = (e: EnemyState, world: World): string => (e.frozen > 0 || world.freeze > 0 ? '#9fdfff' : e.def.color);

export class EntityPresenter implements Presenter {
  readonly #sprites: SpriteCache;
  readonly #pickups: CollectablePainter;
  readonly #inPage: () => boolean;

  /** `inPage`: Modern shows the objects as page elements (`modern-object-layer.ts`), so only their cues are drawn here. */
  constructor(sprites: SpriteCache, inPage: () => boolean = () => false) {
    this.#sprites = sprites;
    this.#inPage = inPage;
    this.#pickups = new CollectablePainter(sprites);
  }

  draw(f: DrawFrame, world: World): void {
    if (!this.#inPage()) this.#collectables(f, world);
    this.#enemies(f, world);
  }

  #collectables(f: DrawFrame, world: World): void {
    const rules = world.config.rules.collectables;
    for (const c of world.collectables) {
      if (c.dead) continue;
      if (isBlinkedOut(c, rules.blinkLast, f.time)) continue;
      const def = rules.kinds[c.kind];
      this.#pickups.draw(f.ctx, c, def.radius, def.sprite, f.reducedMotion);
    }
  }

  #enemies(f: DrawFrame, world: World): void {
    const ctx = f.ctx;
    const inPage = this.#inPage();
    for (const e of world.enemies) {
      if (e.dead) continue;
      const p = f.at(e);
      if (e.spawning > 0) {
        const t = 1 - e.spawning / world.config.rules.levelFlow.portal;
        if (this.#sprites.style === 'futuristic') drawSummonPod(f, this.#sprites, e, p, t);
        ctx.strokeStyle = '#8888ff';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, e.def.size * (0.3 + t * 0.4), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        continue;
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      if (e.attack.phase === 'windup') {
        ctx.strokeStyle = TELEGRAPH;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, e.def.size * 0.65, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        if (e.attack.chosen === 'ram') {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(e.attack.aim) * 60, Math.sin(e.attack.aim) * 60);
          ctx.stroke();
        }
      }
      if (inPage) {
        ctx.restore();
        continue;
      }
      const color = enemyColour(e, world);
      const sprite = this.#sprites.get(e.def.sprite, color, e.def.size);
      // Base/Modern sprites point +x; Futuristic top-down avatars point +y.
      ctx.rotate(enemySpriteRotation(e.heading, this.#sprites.style));
      if (sprite !== null) ctx.drawImage(sprite, -e.def.size / 2, -e.def.size / 2, e.def.size, e.def.size);
      else dot(ctx, { x: 0, y: 0 }, e.def.size / 2, color);
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < e.def.pips; i++) {
        ctx.fillRect(p.x - (e.def.pips * 6) / 2 + i * 6, p.y + e.def.size / 2 + 3, 4, 4);
      }
    }
  }
}
