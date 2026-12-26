/** The style on show and how large it draws text, for everything that is placed by script. */
import { DEFAULT_VISUAL_STYLE, VISUAL_STYLE_IDS, type VisualStyleId } from '../../../../shared/visual-styles.ts';

export const NORMAL_TEXT = 16;
/** Two styles enlarge all text by themselves (style-modern.css, style-futuristic.css). */
export const STYLE_TEXT: Readonly<Record<VisualStyleId, number>> = { retro: 1, modern: 1.25, futuristic: 1.25 };

export function styleNow(): VisualStyleId {
  return VISUAL_STYLE_IDS.find((id) => id === document.body.dataset['style']) ?? DEFAULT_VISUAL_STYLE;
}
