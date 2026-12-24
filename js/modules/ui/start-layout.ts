/**
 * The order of the start screen. A phone shows the game modes right under the
 * title, so a run starts without scrolling. They move in the page itself, not
 * only on the screen: the keyboard and screen readers follow the order that
 * is seen (WCAG 2.4.3).
 */
import type { QueryWatch } from '../app/landscape-play.ts';
import { byId } from './dom.ts';

export function wireStartLayout(phone: QueryWatch): void {
  const play = byId('intro-play', HTMLElement);
  const arrange = (): void => {
    if (phone.matches) byId('intro-head', HTMLElement).after(play);
    else byId('intro-actions', HTMLElement).prepend(play);
  };
  phone.addEventListener('change', arrange);
  arrange();
}
