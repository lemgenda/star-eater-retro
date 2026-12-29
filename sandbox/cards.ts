/**
 * On a phone the pages of the sandbox do not scroll: the rows of their groups
 * stand on cards that fit the screen, turned by a wipe or by the arrows under
 * them. The style sheet decides when: a host that hides what is too high for it
 * (`overflow-y: hidden`) turns cards, any other scrolls as pages do.
 *
 * A group (`.sb-group`) keeps its heading on every card that shows a row of it.
 * Its children are its rows; a table and a box with `data-rows` are opened.
 */
import { onWipe, type Way } from '../js/modules/ui/holo/wipe.ts';
import { pageStarts } from '../js/modules/ui/holo/page-starts.ts';
import { element } from './elements.ts';

const OFF = 'data-off-card';
const HEADING = 'h2, summary';
const BOX = '[data-rows], table, tbody, details[open]';
/** What says something about the row after it, so they share a card. */
const LEAD = '.sb-hint, .part-ship, label';
/** Text that changes with a slider; its row keeps its height. */
const NUMBER = 'output, .val';

export class Cards {
  readonly #host: HTMLElement;
  readonly #nav = element('div', 'sb-turn sb');
  readonly #label = element('span');
  readonly #back: HTMLButtonElement;
  readonly #next: HTMLButtonElement;
  readonly #beyond: (by: Way, act: boolean) => boolean;
  /** The groups and boxes on show, and the rows in them; what leads a row in is part of it. */
  #boxes: HTMLElement[] = [];
  #rows: HTMLElement[][] = [];
  #starts: readonly number[] = [0];
  #card = 0;
  #planned = false;

  /** `beyond` goes on after the last card or before the first one, or only tells whether it could. */
  constructor(host: HTMLElement, beyond: (by: Way, act: boolean) => boolean = () => false) {
    this.#host = host;
    this.#beyond = beyond;
    this.#label.setAttribute('role', 'status');
    this.#back = this.#arrow('\u2039', 'Previous card', -1);
    this.#next = this.#arrow('\u203A', 'Next card', 1);
    this.#nav.append(this.#back, this.#label, this.#next);
    host.after(this.#nav);
    const plan = (): void => {
      this.#plan();
    };
    new ResizeObserver(plan).observe(host);
    new MutationObserver((changes) => {
      if (changes.some(({ target }) => !(target instanceof Element && target.closest(NUMBER) !== null))) plan();
    }).observe(host, { childList: true, subtree: true, attributeFilter: ['hidden', 'open'] });
    host.addEventListener('focusin', ({ target }) => {
      const row = this.#rows.findIndex((one) => target instanceof Node && one.some((part) => part.contains(target)));
      if (row >= 0) this.#turnTo(this.#cardOf(row));
    });
    onWipe(host, (by) => {
      if (this.active && this.#turn(by) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        host.animate([{ translate: `${String(by * 40)}px`, opacity: 0.3 }, { translate: '0', opacity: 1 }], { duration: 160, easing: 'ease-out' });
      }
    });
    this.fit();
  }

  get active(): boolean {
    return getComputedStyle(this.#host).overflowY === 'hidden';
  }

  /** Another part of the page came on show: start at its first or its last card. */
  open(at: 'first' | 'last' = 'first'): void {
    this.#card = at === 'first' ? 0 : Number.MAX_SAFE_INTEGER;
    this.#fit(null);
  }

  /** Cut the page into cards anew; a control in use stays on show. */
  fit(): void {
    const { activeElement } = document;
    const used = this.#rows.find((row) => row.some((part) => part.contains(activeElement) && !part.hasAttribute(OFF)));
    this.#fit(used?.at(-1) ?? null);
  }

  #fit(used: HTMLElement | null): void {
    this.#planned = false;
    for (const part of [...this.#boxes, ...this.#rows.flat()]) part.removeAttribute(OFF);
    this.#boxes = [];
    this.#rows = [];
    this.#nav.hidden = !this.active;
    if (this.#nav.hidden) return;
    for (const group of this.#host.querySelectorAll<HTMLElement>('.sb-group')) {
      if (group.closest('[hidden]') === null) this.#read(group);
    }
    this.#starts = pageStarts(this.#rows.length, (start, end) => {
      this.#show(start, end);
      return this.#host.scrollHeight <= this.#host.clientHeight;
    });
    this.#turnTo(used === null ? Math.min(this.#card, this.#starts.length - 1) : this.#cardOf(this.#rows.findIndex((row) => row.includes(used))));
  }

  #read(box: HTMLElement): void {
    if (box instanceof HTMLDetailsElement) box.open = true;
    this.#boxes.push(box);
    let lead: HTMLElement[] = [];
    for (const part of box.children) {
      if (!(part instanceof HTMLElement) || part.hidden || part.matches('thead')) continue;
      if (part.matches(HEADING) && box.matches('.sb-group')) continue;
      if (part.matches(BOX)) {
        this.#add(lead);
        lead = [];
        this.#read(part);
        continue;
      }
      lead.push(part);
      if (part.matches(LEAD)) continue;
      this.#add(lead);
      lead = [];
    }
    this.#add(lead);
  }

  #add(row: HTMLElement[]): void {
    if (row.length > 0) this.#rows.push(row);
  }

  #show(start: number, end: number): void {
    this.#rows.forEach((row, at) => {
      for (const part of row) part.toggleAttribute(OFF, at < start || at >= end);
    });
    for (const box of this.#boxes) box.toggleAttribute(OFF, !this.#rows.flat().some((part) => box.contains(part) && !part.hasAttribute(OFF)));
  }

  #cardOf(row: number): number {
    return this.#starts.findLastIndex((start) => start <= row);
  }

  #turnTo(card: number): void {
    this.#card = Math.max(0, card);
    this.#show(this.#starts[this.#card] ?? 0, this.#starts[this.#card + 1] ?? this.#rows.length);
    const label = `${String(this.#card + 1)} of ${String(this.#starts.length)}`;
    if (this.#label.textContent !== label) this.#label.textContent = label;
    this.#back.disabled = this.#card === 0 && !this.#beyond(-1, false);
    this.#next.disabled = this.#card === this.#starts.length - 1 && !this.#beyond(1, false);
  }

  /** False at the very end, where nothing moves. */
  #turn(by: Way): boolean {
    const card = this.#card + by;
    if (card < 0 || card >= this.#starts.length) return this.#beyond(by, true);
    this.#turnTo(card);
    return true;
  }

  #arrow(sign: string, name: string, by: Way): HTMLButtonElement {
    const button = element('button', '', sign);
    button.type = 'button';
    button.setAttribute('aria-label', name);
    button.addEventListener('click', () => {
      this.#turn(by);
    });
    return button;
  }

  /** Several changes at once make one fit. */
  #plan(): void {
    if (this.#planned) return;
    this.#planned = true;
    requestAnimationFrame(() => {
      this.fit();
    });
  }
}
