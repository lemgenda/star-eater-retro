/**
 * The presentation styles (docs/modular-ship-prompt-pack.md, Part II):
 * one game, three looks. Free of schema code, like locales.ts, so any
 * module (and the asset tooling) can import it. Retro is the default
 * (owner decision D-01).
 */
export const VISUAL_STYLE_IDS = ['retro', 'modern', 'futuristic'] as const;
export type VisualStyle = (typeof VISUAL_STYLE_IDS)[number];

export const DEFAULT_VISUAL_STYLE: VisualStyle = 'retro';
