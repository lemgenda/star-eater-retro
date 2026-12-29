/** The tabs of the ship page: one panel on show, moved between with the arrow keys as well. */
import { byId } from '../js/modules/ui/dom.ts';

const STEPS: Readonly<Record<string, (at: number, count: number) => number>> = {
  ArrowRight: (at, count) => (at + 1) % count,
  ArrowLeft: (at, count) => (at + count - 1) % count,
  Home: () => 0,
  End: (_at, count) => count - 1,
};

export class Tabs {
  readonly #tabs: readonly HTMLElement[];
  readonly #changed: () => void;

  /** Each tab in `list` names its panel in `aria-controls`; `changed` hears of a tab the user picks. */
  constructor(list: HTMLElement, changed: () => void) {
    this.#tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]')];
    this.#changed = changed;
    this.#tabs.forEach((tab, at) => {
      tab.addEventListener('click', () => {
        this.#open(at);
        changed();
      });
    });
    list.addEventListener('keydown', (event) => {
      const step = STEPS[event.key];
      if (step === undefined) return;
      // The arrow keys fly the ship everywhere else.
      event.preventDefault();
      event.stopPropagation();
      this.#open(step(this.#at, this.#tabs.length));
      this.#tabs[this.#at]?.focus();
      this.#changed();
    });
    this.#open(Math.max(0, this.#at));
  }

  /** The tab beside the one on show; false when there is none. With `act` it opens. */
  step(by: 1 | -1, act: boolean): boolean {
    const at = this.#at + by;
    if (at < 0 || at >= this.#tabs.length) return false;
    if (act) this.#open(at);
    return true;
  }

  get #at(): number {
    return this.#tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true');
  }

  #open(at: number): void {
    this.#tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === at));
      tab.tabIndex = i === at ? 0 : -1;
      byId(tab.getAttribute('aria-controls') ?? '', HTMLElement).hidden = i !== at;
    });
  }
}
