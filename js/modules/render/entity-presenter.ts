/**
 * Collectables and enemies. Enemy colour is gameplay information, so the
 * sprite is tinted with the data colour; variant pips are the non-colour
 * cue (spec 9.1), and attack wind-ups are dashed telegraphs.
 */
import { CollectablePainter } from './collectable-painter.ts';
import { dot, TELEGRAPH, type Frame, type Presenter } from './presenter.ts';
import type { SpriteCache } from './sprite-cache.ts';

export class EntityPresenter implements Presenter {
  readonly #sprites: SpriteCache;
  readonly #pickups: CollectablePainter;

  constructor(sprites: SpriteCache) {
    this.#sprites = sprites;
    this.#pickups = new CollectablePainter(sprites);
  }

  draw(f: Frame): void {
    this.#collectables(f);
    this.#enemies(f);
  }

  reset(): void {
    // Collectables and enemies keep no per-entity memory.
  }

  #collectables(f: Frame): void {
    const rules = f.world.config.rules.collectables;
    for (const c of f.world.collectables) {
      if (c.dead) continue;
      if (c.life < rules.blinkLast && Math.floor(f.time * 4) % 2 === 0) continue;
      const def = rules.kinds[c.kind];
      this.#pickups.draw(f.ctx, c, def.radius, def.sprite, f.reducedMotion);
    }
  }

  #enemies(f: Frame): void {
    const { ctx, world } = f;
    for (const e of world.enemies) {
      if (e.dead) continue;
      const p = f.at(e);
      if (e.spawning > 0) {
        const t = 1 - e.spawning / world.config.rules.levelFlow.portal;
        ctx.strokeStyle = '#8888ff';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, e.def.size * (0.3 + t * 0.4), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        continue;
      }
      const frozen = e.frozen > 0 || world.freeze > 0;
      const color = frozen ? '#9fdfff' : e.def.color;
      const sprite = this.#sprites.get(e.def.sprite, color, e.def.size);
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
      // The Font Awesome vehicle sprites point along +x, matching angle 0.
      ctx.rotate(e.heading);
      if (sprite !== null) ctx.drawImage(sprite, -e.def.size / 2, -e.def.size / 2, e.def.size, e.def.size);
      else dot(ctx, { x: 0, y: 0 }, e.def.size / 2, color);
      ctx.restore();
      // Variant pips: a non-colour cue (spec 9.1).
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < e.def.pips; i++) {
        ctx.fillRect(p.x - (e.def.pips * 6) / 2 + i * 6, p.y + e.def.size / 2 + 3, 4, 4);
      }
    }
  }
}
