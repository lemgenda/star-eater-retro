/**
 * The HUD cues drawn on the canvas, over the play layers: pickups flying
 * to their HUD slot, edge markers for rare items, and the fallback ring.
 */
import { drawFallbackRing, drawFlyers, drawRareMarkers } from './arena-cues.ts';
import type { Effects } from './effects.ts';
import type { Frame, Presenter } from './presenter.ts';

export class HudPresenter implements Presenter {
  readonly #effects: Effects;

  constructor(effects: Effects) {
    this.#effects = effects;
  }

  draw(f: Frame): void {
    const { ctx, world } = f;
    drawFlyers(ctx, this.#effects.flyers, f.at(world.player));
    drawRareMarkers(ctx, world, f.time, f.reducedMotion);
    drawFallbackRing(ctx, world, world.config.rules.arena.width, world.config.rules.arena.height);
  }

  reset(): void {
    // The cues read Effects and the world each frame; nothing to forget.
  }
}
