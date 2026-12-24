/**
 * Parts that fold on a phone. Every `data-fold` box gets a button with the
 * words of its heading; on a phone the button stands for the heading and
 * opens the box, on a larger screen the box is always open as written.
 */
import type { QueryWatch } from '../app/landscape-play.ts';
import { make } from './dom.ts';

export function wireFolds(phone: QueryWatch, root: ParentNode = document): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-fold]')) {
    const heading = box.querySelector('h3');
    if (heading === null) throw new Error('A data-fold box needs an h3');
    const toggle = make('button', heading.textContent, 'button fold-toggle');
    toggle.type = 'button';
    // The words follow the language with the rest of the page (dom.ts).
    toggle.dataset['i18n'] = heading.dataset['i18n'] ?? '';
    const head = make('h3', undefined, 'fold-head');
    head.append(toggle);
    box.prepend(head);

    const open = (shown: boolean): void => {
      box.dataset['fold'] = shown ? 'open' : 'closed';
      toggle.setAttribute('aria-expanded', String(shown));
    };
    const arrange = (): void => {
      head.hidden = !phone.matches;
      heading.hidden = phone.matches;
      open(!phone.matches);
    };
    toggle.addEventListener('click', () => {
      open(box.dataset['fold'] === 'closed');
    });
    phone.addEventListener('change', arrange);
    arrange();
  }
}
