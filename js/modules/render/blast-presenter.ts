/**
 * Explosions of the Futuristic style, played from its prepared image strips.
 * The other styles show the same blasts as particles and rings only, and so
 * does Futuristic while a strip is not loaded.
 */
import type { Blast, BlastKind, Effects } from './effects.ts';
import type { DrawFrame, Presenter } from './presenter.ts';
import type { SpriteCache } from './sprite-cache.ts';

interface StripArt {
  readonly name: string;
  /** Horizontal centre of the blast in each square frame, measured on the art: some frames sit off centre. */
  readonly centres: readonly number[];
}

export const BLAST_ART: Readonly<Record<BlastKind, StripArt>> = {
  fire: { name: 'blast-fire', centres: [0.49, 0.4, 0.5, 0.51, 0.51, 0.52] },
  plasma: { name: 'blast-plasma', centres: [0.5, 0.41, 0.49, 0.49, 0.5, 0.51] },
};

/** The fullest frame: Reduce motion fades this one out instead of playing the strip. */
const STILL_FRAME = 2;

/** Frame of the strip to show and its opacity. */
export function blastFrame(blast: Blast, frames: number, reducedMotion: boolean): { readonly index: number; readonly alpha: number } {
  const left = Math.min(1, Math.max(0, blast.life / blast.max));
  if (reducedMotion) return { index: STILL_FRAME, alpha: left * 0.6 };
  return { index: Math.min(frames - 1, Math.floor((1 - left) * frames)), alpha: 1 };
}

export class BlastPresenter implements Presenter {
  readonly #sprites: SpriteCache;
  readonly #effects: Effects;

  constructor(sprites: SpriteCache, effects: Effects) {
    this.#sprites = sprites;
    this.#effects = effects;
  }

  draw(f: DrawFrame): void {
    if (this.#sprites.style !== 'futuristic') return;
    const { ctx } = f;
    ctx.save();
    for (const blast of this.#effects.blasts) {
      const { name, centres } = BLAST_ART[blast.kind];
      const strip = this.#sprites.image(name);
      if (strip === null) continue;
      const { index, alpha } = blastFrame(blast, centres.length, f.reducedMotion);
      const cell = strip.naturalHeight;
      ctx.globalAlpha = alpha;
      ctx.drawImage(strip, index * cell, 0, cell, cell, blast.x - (centres[index] ?? 0.5) * blast.size, blast.y - blast.size / 2, blast.size, blast.size);
    }
    ctx.restore();
  }
}
