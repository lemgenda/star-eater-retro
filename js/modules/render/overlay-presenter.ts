/**
 * The overlay layer, drawn last: shock rings, particles and score popups,
 * pickups flying to the ship, rare-pickup edge markers, the survival
 * survival ring, the hit tint, the boss-defeat flash and the warp border.
 */
import type { World } from '../world/types.ts';
import { drawSurviveRing, drawFlyers, drawRareMarkers } from './arena-cues.ts';
import type { Effects } from './effects.ts';
import { arenaFont, type DrawFrame, type Presenter } from './presenter.ts';

/** How far a full-screen tint reaches past the field, so screen shake never bares an edge. */
export const SCREEN_BLEED = 24;

/**
 * Opacity of the white boss-defeat flash. Full by default: the flash is
 * part of the game's feel. A player who opts in to Reduced motion gets a
 * soft glow instead (WCAG 2.3.3); the system setting is not followed.
 */
export const flashAlpha = (flash: number, reducedMotion: boolean): number => (reducedMotion ? 0.15 : 0.55) * flash;

export class OverlayPresenter implements Presenter {
  readonly #effects: Effects;
  readonly #modern: () => boolean;

  constructor(effects: Effects, modern: () => boolean = () => false) {
    this.#effects = effects;
    this.#modern = modern;
  }

  draw(f: DrawFrame, world: World): void {
    if (this.#modern()) return;
    const ctx = f.ctx;
    const { width: w, height: h } = f;
    this.#fx(ctx, arenaFont(f, 12));
    drawFlyers(ctx, this.#effects.flyers, f.at(world.player));
    drawRareMarkers(ctx, world, f.time, f.reducedMotion);
    drawSurviveRing(ctx, world, w, h);
    if (this.#effects.hitTint > 0) {
      ctx.fillStyle = `rgba(255, 40, 60, ${0.18 * this.#effects.hitTint})`;
      ctx.fillRect(-SCREEN_BLEED, -SCREEN_BLEED, w + 2 * SCREEN_BLEED, h + 2 * SCREEN_BLEED);
    }
    if (this.#effects.flash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha(this.#effects.flash, f.reducedMotion)})`;
      ctx.fillRect(-SCREEN_BLEED, -SCREEN_BLEED, w + 2 * SCREEN_BLEED, h + 2 * SCREEN_BLEED);
    }
    if (world.player.warped > 0) {
      ctx.strokeStyle = '#c77dff';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
    }
  }

  #fx(ctx: CanvasRenderingContext2D, font: string): void {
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
    // Setting a font makes the browser bring the styles of the page up to date, so not in every frame.
    if (this.#effects.popups.length === 0) return;
    ctx.font = font;
    ctx.textAlign = 'center';
    for (const pop of this.#effects.popups) {
      ctx.globalAlpha = Math.min(1, pop.life * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }
}
