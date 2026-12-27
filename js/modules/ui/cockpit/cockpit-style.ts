/** The style on show and how large it draws text, for everything that is placed by script. */
import type { ViewSize } from './cockpit-layout.ts';
import { DEFAULT_VISUAL_STYLE, VISUAL_STYLE_IDS, type VisualStyleId } from '../../../../shared/visual-styles.ts';

const NORMAL_TEXT = 16;
/** Two styles enlarge all text by themselves (style-modern.css, style-futuristic.css). */
const STYLE_TEXT: Readonly<Record<VisualStyleId, number>> = { retro: 1, modern: 1.25, futuristic: 1.25 };

export function styleNow(): VisualStyleId {
  return VISUAL_STYLE_IDS.find((id) => id === document.body.dataset['style']) ?? DEFAULT_VISUAL_STYLE;
}

/**
 * The window and the size of its text. `clientWidth` would lay out the whole
 * page first, just before everything moves; the start screen has no scroll bar
 * that would make a difference (cockpit.css).
 */
export function viewNow(style: VisualStyleId): ViewSize {
  const text = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || NORMAL_TEXT;
  return { width: window.innerWidth, height: window.innerHeight, textScale: text / NORMAL_TEXT / STYLE_TEXT[style] };
}
