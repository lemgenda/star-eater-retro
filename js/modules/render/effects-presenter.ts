/**
 * Event-driven effects over the play layers: rings, particles and score
 * pop-ups.
 */
import type { Effects } from './effects.ts';
import type { Frame, Presenter } from './presenter.ts';

export class EffectsPresenter implements Presenter {
  readonly #effects: Effects;

  constructor(effects: Effects) {
    this.#effects = effects;
  }

  draw(f: Frame): void {
    this.#fx(f.ctx);
  }

  reset(): void {
    // The effects list is owned and cleared by Effects itself.
  }

  #fx(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const ring of this.#effects.rings) {
      const t = 1 - ring.life / ring.max;
      const eased = 1 - (1 - t) * (1 - t);
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = ring.width * (1 - t * 0.6);
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.from + (ring.to - ring.from) * eased, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    for (const pt of this.#effects.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    ctx.font = '12px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    for (const pop of this.#effects.popups) {
      ctx.globalAlpha = Math.min(1, pop.life * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }
}
