/**
 * A page of the holoscreen that is higher than its window becomes cards: its
 * rows, texts and buttons are shown a windowful at a time instead of being
 * scrolled. The arrows with "1 / 3" stand in the head of the window and are
 * there only while they are needed. Lists that turn their own pages
 * (holo-pager.ts) are left alone.
 *
 * Rows out of sight carry `data-off-card`, so `hidden` stays with the code that
 * fills the page. Messages (`role="status"` and `"alert"`) stand on every card.
 */
import { make, setText } from '../dom.ts';
import { t } from '../i18n.ts';
import { pageStarts } from './page-starts.ts';

const OFF = 'data-off-card';
/** Boxes that only hold others: one that would leave half a card empty is opened. */
const BOXES = 'div, section, fieldset, ul, ol, dl';
const MESSAGES = '[role="status"], [role="alert"]';
/** What must not stand alone at the end of a card. */
const LEADS = 'h2, h3, h4, dt';

/** The parts of a page that may go on different cards; a heading keeps what follows it. */
export function cardUnits(body: HTMLElement, room: number): HTMLElement[][] {
  const units: HTMLElement[][] = [];
  let lead: HTMLElement[] = [];
  const add = (parent: HTMLElement): void => {
    for (const part of parent.children) {
      if (!(part instanceof HTMLElement) || part.hidden || part.matches(MESSAGES)) continue;
      if (part.matches(BOXES) && part.childElementCount > 1 && part.offsetHeight > room / 2) {
        add(part);
        continue;
      }
      lead.push(part);
      if (part.matches(LEADS)) continue;
      units.push(lead);
      lead = [];
    }
  };
  add(body);
  if (lead.length > 0) units.push(lead);
  return units;
}

export class HoloCards {
  readonly #dialog: HTMLDialogElement;
  readonly #nav = make('div', undefined, 'holo-pager holo-cards');
  readonly #label = make('span', undefined, 'holo-count');
  #body: HTMLElement | null = null;
  #units: HTMLElement[][] = [];
  #starts: readonly number[] = [0];
  #card = 0;
  #planned = false;

  constructor(dialog: HTMLDialogElement) {
    this.#dialog = dialog;
    this.#label.setAttribute('role', 'status');
    this.#nav.append(this.#arrow('previous', -1), this.#label, this.#arrow('next', 1));
    this.#nav.hidden = true;
    // A question that must be answered has no close button.
    const close = dialog.querySelector('.holo-head > .holo-close');
    if (close === null) dialog.querySelector('.holo-head')?.append(this.#nav);
    else close.before(this.#nav);
    const plan = (): void => {
      this.#plan();
    };
    const sizes = new ResizeObserver(plan);
    for (const body of dialog.querySelectorAll('.holo-body')) sizes.observe(body);
    for (const main of dialog.querySelectorAll('.holo-main')) {
      new MutationObserver(plan).observe(main, { childList: true, subtree: true, characterData: true, attributeFilter: ['hidden'] });
    }
    // A field that is asked for, or reached with the Next key, brings its card.
    for (const event of ['invalid', 'focusin']) {
      dialog.addEventListener(event, ({ target }) => {
        if (target instanceof HTMLElement) this.#bring(target);
      }, true);
    }
  }

  /** Cut the page on show anew. */
  fit(): void {
    this.#planned = false;
    // While the player types, one row stands alone (typing-view.ts).
    if (this.#dialog.hasAttribute('data-typing')) return;
    const body = this.#shown();
    if (body !== this.#body) this.#card = 0;
    this.#release();
    this.#body = body;
    if (body !== null) {
      const room = body.clientHeight;
      const { paddingTop, paddingBottom } = getComputedStyle(body);
      const inner = room - (parseFloat(paddingTop) || 0) - (parseFloat(paddingBottom) || 0);
      if (body.scrollHeight > room) this.#units = cardUnits(body, inner);
      this.#starts = pageStarts(this.#units.length, (start, end) => {
        this.#show(start, end);
        return body.scrollHeight <= room;
      });
    }
    this.#turnTo(Math.min(this.#card, this.#starts.length - 1));
  }

  /** One card on or back; false at the end, where nothing moves. */
  turn(by: 1 | -1): boolean {
    // Another page came on show since the last frame.
    if (this.#shown() !== this.#body) this.fit();
    const card = this.#card + by;
    if (card < 0 || card >= this.#starts.length) return false;
    this.#turnTo(card);
    return true;
  }

  /** The body of the page on show, when it has no list with arrows of its own. */
  #shown(): HTMLElement | null {
    const bodies = [...this.#dialog.querySelectorAll<HTMLElement>('.holo-page:not([hidden]) .holo-body')];
    const body = bodies.find((one) => one.clientHeight > 0);
    return body === undefined || body.closest('.holo-page')?.querySelector('.holo-pager') !== null ? null : body;
  }

  #release(): void {
    for (const part of this.#units.flat()) part.removeAttribute(OFF);
    this.#units = [];
    this.#starts = [0];
  }

  #show(start: number, end: number): void {
    for (const [i, unit] of this.#units.entries()) {
      for (const part of unit) part.toggleAttribute(OFF, i < start || i >= end);
    }
  }

  #turnTo(card: number): void {
    this.#card = card;
    this.#show(this.#starts[card] ?? 0, this.#starts[card + 1] ?? this.#units.length);
    this.#nav.hidden = this.#starts.length === 1;
    setText(this.#label, t('holo.page', { page: card + 1, count: this.#starts.length }));
    this.#body?.scrollTo(0, 0);
  }

  #bring(target: HTMLElement): void {
    const unit = this.#units.findIndex((parts) => parts.some((part) => part.contains(target)));
    if (unit < 0) return;
    const card = this.#starts.findLastIndex((start) => start <= unit);
    if (card !== this.#card) this.#turnTo(card);
  }

  /** At most once per frame, and never from inside the notice of a size. */
  #plan(): void {
    if (this.#planned) return;
    this.#planned = true;
    requestAnimationFrame(() => {
      this.fit();
    });
  }

  #arrow(way: 'previous' | 'next', by: 1 | -1): HTMLButtonElement {
    const button = make('button', undefined, 'holo-button holo-turn');
    button.type = 'button';
    button.dataset['turn'] = way;
    button.dataset['i18nLabel'] = `holo.${way}`;
    button.setAttribute('aria-label', t(`holo.${way}`));
    button.addEventListener('click', () => {
      // Round, like the arrows of a list: the pressed arrow never goes away.
      if (!this.turn(by)) this.#turnTo(by === 1 ? 0 : this.#starts.length - 1);
    });
    return button;
  }
}
