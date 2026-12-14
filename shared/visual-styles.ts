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

/**
 * Arena units per pixel of a pixel-art style (Stage 9): the whole arena,
 * sprites and drawn effects alike, is drawn on this one grid and scaled up
 * without smoothing. `tooling/sprite-art/render.py` makes the Retro
 * sprites at the size they are drawn on it.
 */
const PIXEL_GRID: Readonly<Partial<Record<VisualStyleId, number>>> = { retro: 2 };

/** The pixel grid of `style` in arena units, or null for a smooth style. */
export const pixelGridOf = (style: VisualStyleId): number | null => PIXEL_GRID[style] ?? null;

/** Styles drawn as pixel art: their sprites scale without smoothing, so pixels stay square. */
export const PIXEL_ART_STYLES: readonly VisualStyleId[] = VISUAL_STYLE_IDS.filter((style) => pixelGridOf(style) !== null);

/** Drawn frames per second of a pixel-art style: its animation moves in whole steps. */
export const PIXEL_ANIMATION_FPS = 12;

/** Styles whose sound effects are the synth's chip patches rather than the recordings (Stage 9). */
export const CHIP_SOUND_STYLES: readonly VisualStyleId[] = ['retro'];
