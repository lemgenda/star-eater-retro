/**
 * What a page of the sandbox shows: one part of it at a time, named over the
 * panel. An element of the page says in `data-part` which part it belongs to;
 * one with `data-beside` also stands beside other parts where there is room.
 */
import { byId } from '../js/modules/ui/dom.ts';
import { partsOf, type MenuPageId, type MenuPart } from './menu/menu-pages.ts';

export class PartView {
  readonly #parts: readonly MenuPart[];
  readonly #changed: (part: string) => void;
  readonly #room = window.matchMedia('(width > 900px)');
  #at = -1;

  constructor(page: MenuPageId, changed: (part: string) => void) {
    this.#parts = partsOf(page);
    this.#changed = changed;
    this.#room.addEventListener('change', () => {
      this.#show();
    });
  }

  /** Whether the page has this part; if so it comes on show. */
  open(id: string): boolean {
    const at = this.#parts.findIndex((part) => part.id === id);
    if (at < 0) return false;
    this.#at = at;
    this.#show();
    this.#changed(id);
    return true;
  }

  /** The part beside the one on show; false when there is none. With `act` it opens. */
  step(by: 1 | -1, act: boolean): boolean {
    const part = this.#parts[this.#at + by];
    return part !== undefined && (!act || this.open(part.id));
  }

  #show(): void {
    const part = this.#parts[this.#at];
    if (part === undefined) return;
    byId('sidebar', HTMLElement).hidden = false;
    byId('part-title', HTMLElement).textContent = part.title ?? part.name;
    for (const element of document.querySelectorAll<HTMLElement>('[data-part]')) {
      const own = element.dataset['part'] === part.id;
      const beside = !own && this.#room.matches && (element.dataset['beside'] ?? '').split(' ').includes(part.id);
      element.hidden = !own && !beside;
      element.classList.toggle('is-beside', beside);
    }
  }
}
