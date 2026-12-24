/** Puts the player's touch settings on the page: size, visibility and hand (css/components/touch-controls.css). */
import type { Settings } from '../persistence/settings.ts';

export function applyTouchLayout(root: HTMLElement, settings: Pick<Settings, 'touchSize' | 'touchOpacity' | 'leftHanded'>): void {
  root.style.setProperty('--touch-scale', String(settings.touchSize));
  root.style.setProperty('--touch-opacity', String(settings.touchOpacity));
  root.dataset['hand'] = settings.leftHanded ? 'left' : 'right';
}
