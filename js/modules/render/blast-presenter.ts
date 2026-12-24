/**
 * Explosions and projectile hits of the Futuristic style, played from its
 * prepared image strips. The other styles show the same blasts as particles and
 * rings only, and so does Futuristic while a strip is not loaded.
 */
import type { Blast, BlastKind, Effects } from './effects.ts';
import type { DrawFrame, Presenter } from './presenter.ts';
import type { SpriteCache } from './sprite-cache.ts';

interface StripArt {
  readonly name: string;
  /** Horizontal centre of the blast in each square frame, measured on the art: some frames sit off centre. */
  readonly centres: readonly number[];
  /** Frames of the strip before the first one of the blast. */
  readonly skip: number;
  /** The fullest frame: Reduce motion fades this one out instead of playing the strip. */
  readonly still: number;
}

export const BLAST_ART: Readonly<Record<'fire' | 'plasma', StripArt>> = {
  fire: { name: 'blast-fire', centres: [0.49, 0.4, 0.5, 0.51, 0.51, 0.52], skip: 0, still: 2 },
  plasma: { name: 'blast-plasma', centres: [0.5, 0.41, 0.49, 0.49, 0.5, 0.51], skip: 0, still: 2 },
};

/** Flight frames come before the hit frames in a projectile sheet. */
const stripOf = (kind: BlastKind): StripArt =>
  typeof kind === 'string' ? BLAST_ART[kind] : { name: kind.sprite, centres: kind.hit, skip: kind.flight.length, still: 1 };

/** Frame of the strip to show and its opacity. */
export function blastFrame(blast: Blast, { centres, still }: Pick<StripArt, 'centres' | 'still'>, reducedMotion: boolean): { readonly index: number; readonly alpha: number } {
  const left = Math.min(1, Math.max(0, blast.life / blast.max));
  if (reducedMotion) return { index: still, alpha: left * 0.6 };
  return { index: Math.min(centres.length - 1, Math.floor((1 - left) * centres.length)), alpha: 1 };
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
    for (const blast of this.#effects.blasts) {
      const art = stripOf(blast.kind);
      const { name, centres, skip } = art;
      const strip = this.#sprites.image(name);
      if (strip === null) continue;
      const { index, alpha } = blastFrame(blast, art, f.reducedMotion);
      const cell = strip.naturalHeight;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(blast.x, blast.y);
      ctx.rotate(blast.angle);
      ctx.drawImage(strip, (skip + index) * cell, 0, cell, cell, -(centres[index] ?? 0.5) * blast.size, -blast.size / 2, blast.size, blast.size);
      ctx.restore();
    }
  }
}
