/**
 * The pages of a window in the green holoscreen. Its tabs stand in one column
 * and name their page with `aria-controls`; the arrow keys walk through them.
 * A page may lead on to a step, such as a new password: a button with
 * `data-step` opens it, on the field it may name in `data-focus`, and one with
 * `data-back` leaves it. A step names the tab it belongs to in `data-of`, and
 * any page may bring a title of its own in `data-title`. A closed window shows
 * its first page the next time.
 */
import { byId, setText } from '../dom.ts';
import { isStringKey, t } from '../i18n.ts';

const NEXT = new Set(['ArrowDown', 'ArrowRight']);
const PREVIOUS = new Set(['ArrowUp', 'ArrowLeft']);

/** The first thing to use on a page. */
export function focusFirst(page: HTMLElement): void {
  const parts = page.querySelectorAll<HTMLElement>('input:not([aria-hidden]), select, button');
  [...parts].find((part) => part.closest('[hidden]') === null)?.focus();
}

export class HoloPages {
  readonly #dialog: HTMLDialogElement;
  readonly #tabs: HTMLButtonElement[];
  readonly #pages: HTMLElement[];
  readonly #title: HTMLElement;
  readonly #ownTitle: string;
  readonly #selected: (tab: HTMLButtonElement) => void;
  /** What opened each step; the focus returns there. */
  readonly #openers = new Map<string, HTMLElement>();

  /** `selected` hears every tab that is shown, for a page that fills itself. */
  constructor(dialog: HTMLDialogElement, selected: (tab: HTMLButtonElement) => void = () => undefined) {
    this.#dialog = dialog;
    this.#selected = selected;
    this.#tabs = [...dialog.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    this.#pages = [...dialog.querySelectorAll<HTMLElement>('.holo-page')];
    this.#title = byId(dialog.getAttribute('aria-labelledby') ?? '', HTMLElement);
    this.#ownTitle = this.#title.dataset['i18n'] ?? '';
    for (const tab of this.#tabs) {
      tab.addEventListener('click', () => {
        this.select(tab);
      });
      tab.addEventListener('keydown', (event) => {
        this.#onKey(event, tab);
      });
    }
    for (const button of dialog.querySelectorAll<HTMLElement>('[data-step], [data-back]')) {
      button.addEventListener('click', () => {
        this.#turn(button);
      });
    }
    dialog.addEventListener('close', () => {
      this.#openers.clear();
      this.#mark(this.#open[0]);
    });
    this.#mark(this.#tabs[0]);
  }

  /** The first page a player may open. */
  first(): void {
    const tab = this.#open[0];
    if (tab !== undefined) this.select(tab);
  }

  select(tab: HTMLButtonElement): void {
    this.turnTo(tab);
    // On a phone the column of tabs is longer than the window.
    tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    this.#selected(tab);
  }

  /** Show the page of a tab without telling anyone. */
  turnTo(tab: HTMLButtonElement): void {
    this.#mark(tab);
  }

  /** Show a page or a step by its id. */
  show(id: string): void {
    const page = byId(id, HTMLElement);
    const tab = this.#tabs.find((other) => other.id === page.dataset['of'] || other.getAttribute('aria-controls') === id);
    this.#mark(tab, page);
  }

  /** Go into a step; the focus returns to `opener` when the player leaves it. */
  enter(id: string, opener: HTMLElement): void {
    this.#openers.set(id, opener);
    this.show(id);
    focusFirst(byId(id, HTMLElement));
  }

  /** Leave a step for `id`; the focus returns to what opened the step. */
  leave(step: string, id: string): void {
    this.show(id);
    const opener = this.#openers.get(step);
    const tab = this.#tabs.find((other) => other.getAttribute('aria-selected') === 'true');
    (opener?.isConnected === true && opener.closest('[hidden]') === null ? opener : tab)?.focus();
  }

  /** Tabs that have nothing for this player or this device go away. */
  offer(available: (tab: HTMLButtonElement) => boolean): void {
    for (const tab of this.#tabs) tab.hidden = !available(tab);
    if (this.#tabs.some((tab) => tab.hidden && tab.getAttribute('aria-selected') === 'true')) this.first();
  }

  get #open(): HTMLButtonElement[] {
    return this.#tabs.filter((tab) => !tab.hidden);
  }

  #onKey(event: KeyboardEvent, tab: HTMLButtonElement): void {
    const step = NEXT.has(event.key) ? 1 : PREVIOUS.has(event.key) ? -1 : 0;
    if (step === 0) return;
    const tabs = this.#open;
    const target = tabs[(tabs.indexOf(tab) + step + tabs.length) % tabs.length];
    if (target === undefined) return;
    event.preventDefault();
    target.focus();
    this.select(target);
  }

  /** Into a step, or out of it and back to where it was opened. */
  #turn(button: HTMLElement): void {
    const step = button.dataset['step'];
    if (step !== undefined) {
      this.enter(step, button);
      const field = button.dataset['focus'];
      if (field !== undefined) byId(field, HTMLElement).focus();
      return;
    }
    this.leave(button.closest('.holo-page')?.id ?? '', button.dataset['back'] ?? '');
  }

  #mark(tab: HTMLButtonElement | undefined, page?: HTMLElement): void {
    for (const other of this.#tabs) {
      const chosen = other === tab;
      other.setAttribute('aria-selected', String(chosen));
      other.tabIndex = chosen ? 0 : -1;
    }
    const shown = page ?? this.#pages.find((other) => other.id === tab?.getAttribute('aria-controls'));
    for (const other of this.#pages) other.hidden = other !== shown;
    // The key stays on the title, so a language change reaches it.
    const key = shown?.dataset['title'] ?? this.#ownTitle;
    if (!isStringKey(key)) throw new Error(`#${this.#dialog.id} has no title "${key}"`);
    this.#title.dataset['i18n'] = key;
    setText(this.#title, t(key));
  }
}
