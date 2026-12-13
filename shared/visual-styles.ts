/**
 * The presentation styles (docs/modular-ship-prompt-pack.md, Part II):
 * one game, three looks. Free of schema code, like locales.ts, so any
 * module (and the asset tooling) can import it. Retro is the default
 * (owner decision D-01).
 */
export const VISUAL_STYLE_IDS = ['retro', 'modern', 'futuristic'] as const;

export type VisualStyleId = (typeof VISUAL_STYLE_IDS)[number];

/** The style every player starts with, and the only one when signed out (D-01). */
export const DEFAULT_VISUAL_STYLE: VisualStyleId = 'retro';

/**
 * The style that owns today's art (`assets/images/design/`). Every style
 * falls back to it, one asset at a time, until its own art exists (D-01).
 */
export const BASE_ART_STYLE: VisualStyleId = 'modern';

/** Styles drawn as pixel art: their sprites scale without smoothing, so pixels stay square. */
export const PIXEL_ART_STYLES: readonly VisualStyleId[] = ['retro'];
