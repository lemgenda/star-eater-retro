/** What the four pages of the sandbox share: the round menu, one part on show, and cards on phones. */
import { byId } from '../js/modules/ui/dom.ts';
import type { VisualStyleId } from '../shared/visual-styles.ts';
import { Cards } from './cards.ts';
import { partsOf, type MenuPageId } from './menu/menu-pages.ts';
import { RoundMenu } from './menu/round-menu.ts';
import { PartView } from './part-view.ts';

export class SandboxPage {
  readonly #menu: RoundMenu;
  readonly #parts: PartView;
  readonly #cards: Cards;

  /**
   * `cards` holds the parts of the page. A page with an arena starts with the
   * arena alone, any other one with its first part; an address with a part
   * (`#flight`) starts with that one.
   */
  constructor(page: MenuPageId, cards: HTMLElement, arena: boolean) {
    this.#parts = new PartView(page, (part) => {
      window.history.replaceState(null, '', `#${part}`);
      this.#menu.mark(part);
    });
    this.#menu = new RoundMenu(page, window.localStorage, (part) => {
      this.#open(part);
      byId('part-title', HTMLElement).focus({ preventScroll: true });
    });
    this.#cards = new Cards(cards, (by, act) => {
      const there = this.#parts.step(by, act);
      if (there && act) this.#cards.open(by === 1 ? 'first' : 'last');
      return there;
    });
    const asked = (): boolean => this.#open(window.location.hash.slice(1));
    window.addEventListener('hashchange', asked);
    if (!asked() && !arena) this.#open(partsOf(page)[0]?.id ?? '');
  }

  get look(): VisualStyleId {
    return this.#menu.look;
  }

  /** Another style came on show: the menu follows it. */
  show(look: VisualStyleId): void {
    this.#menu.show(look);
  }

  #open(part: string): boolean {
    const there = this.#parts.open(part);
    if (there) this.#cards.open();
    return there;
  }
}
