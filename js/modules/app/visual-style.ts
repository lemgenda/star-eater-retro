/**
 * Applies a presentation style: loads its sprites, then marks the page
 * with body[data-style] so the style's CSS tokens apply. Gameplay never
 * reads the style.
 */
import type { VisualStyle } from '../../../shared/visual-styles.ts';
import type { SpriteCache } from '../render/sprite-cache.ts';

export interface VisualStyleTargets {
  readonly body: HTMLElement;
  readonly sprites: Pick<SpriteCache, 'load'>;
}

export async function applyVisualStyle(style: VisualStyle, targets: VisualStyleTargets): Promise<void> {
  await targets.sprites.load(style);
  targets.body.dataset['style'] = style;
}
