/**
 * Whole-screen overlays drawn last: the red hit tint, the boss-defeat
 * flash and the warp border.
 */
import type { Effects } from './effects.ts';
import type { Frame, Presenter } from './presenter.ts';

/**
 * Opacity of the white boss-defeat flash. Full by default: the flash is
 * part of the game's feel. A player who opts in to Reduced motion gets a
 * soft glow instead (WCAG 2.3.3); the system setting is not followed.
 */
export const flashAlpha = (flash: number, reducedMotion: boolean): number => (reducedMotion ? 0.15 : 0.55) * flash;

export class ScreenPresenter implements Presenter {
  readonly #effects: Effects;

  constructor(effects: Effects) {
    this.#effects = effects;
  }

  draw(f: Frame): void {
    const { ctx, world } = f;
    const w = world.config.rules.arena.width;
    const h = world.config.rules.arena.height;
    if (this.#effects.hitTint > 0) {
      ctx.fillStyle = `rgba(255, 40, 60, ${0.18 * this.#effects.hitTint})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (this.#effects.flash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha(this.#effects.flash, f.reducedMotion)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (world.player.warped > 0) {
      ctx.strokeStyle = '#c77dff';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
    }
  }

  reset(): void {
    // Overlays read Effects and the world each frame; nothing to forget.
  }
}
