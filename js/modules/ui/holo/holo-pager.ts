/**
 * A long list in a window of the holoscreen, cut into pages instead of
 * scrolling. It shows as many entries as the window really has room for, so
 * it fits every screen, style and language. Where the page may grow (the plain
 * list on an upright phone) everything fits and the arrows stay away.
 *
 * The arrows stand in a `.holo-pager` that names its list in `data-list` and
 * the entries in `data-entries`; `data-count="entries"` counts entries
 * ("1 to 8 of 50") instead of pages ("1 / 3").
 */
import { byId, setText } from '../dom.ts';
import { t } from '../i18n.ts';

/** Where each page starts: `fits` tries the entries from `start` up to `end`. */
export function pageStarts(count: number, fits: (start: number, end: number) => boolean): number[] {
  const starts = [0];
  let start = 0;
  while (start < count && !fits(start, count)) {
    // The largest number of entries that fits; one always shows, however high it is.
    let low = 1;
    let high = count - start - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (fits(start, start + middle)) low = middle;
      else high = middle - 1;
    }
    start += low;
    if (start < count) starts.push(start);
  }
  return starts;
}

export class HoloPager {
  readonly #foot: HTMLElement;
  readonly #list: HTMLElement;
  readonly #body: HTMLElement;
  readonly #label: HTMLElement;
  #starts: readonly number[] = [0];
  #page = 0;
  #planned = false;

  constructor(foot: HTMLElement) {
    this.#foot = foot;
    this.#list = byId(foot.dataset['list'] ?? '', HTMLElement);
    const body = this.#list.closest<HTMLElement>('.holo-body');
    const label = foot.querySelector<HTMLElement>('.holo-count');
    if (body === null || label === null) throw new Error(`The arrows of #${this.#list.id} stand in no window`);
    this.#body = body;
    this.#label = label;
    for (const button of foot.querySelectorAll<HTMLButtonElement>('[data-turn]')) {
      button.addEventListener('click', () => {
        const by = button.dataset['turn'] === 'next' ? 1 : -1;
        if (!this.turn(by)) this.#turnTo(by === 1 ? 0 : this.#starts.length - 1);
      });
    }
    new MutationObserver((changes) => {
      // `data-shows` names what the list shows: another list starts at its first page.
      if (changes.some((change) => change.type === 'attributes')) this.#page = 0;
      this.#plan();
    }).observe(this.#list, { childList: true, subtree: true, attributeFilter: ['data-shows'] });
    new ResizeObserver(() => {
      // Out of sight: the next look starts at the first page.
      if (this.#body.clientHeight === 0) this.#page = 0;
      this.#plan();
    }).observe(this.#body);
    this.fit();
  }

  /** Whether the list is on show; a closed window or another page has no height. */
  get shown(): boolean {
    return this.#body.clientHeight > 0;
  }

  isIn(window: HTMLElement): boolean {
    return window.contains(this.#foot);
  }

  /** One page on or back; false at the end, where nothing moves. */
  turn(by: 1 | -1): boolean {
    const page = this.#page + by;
    if (page < 0 || page >= this.#starts.length) return false;
    this.#turnTo(page);
    return true;
  }

  get #entries(): HTMLElement[] {
    return [...this.#list.querySelectorAll<HTMLElement>(this.#foot.dataset['entries'] ?? ':scope > *')];
  }

  /** Cut the list anew; also after a change that moves nothing, such as another language. */
  fit(): void {
    this.#planned = false;
    const entries = this.#entries;
    const show = (start: number, end: number): void => {
      for (const [i, entry] of entries.entries()) entry.hidden = i < start || i >= end;
    };
    this.#starts = pageStarts(entries.length, (start, end) => {
      show(start, end);
      return this.#body.scrollHeight <= this.#body.clientHeight;
    });
    this.#page = Math.min(this.#page, this.#starts.length - 1);
    const start = this.#starts[this.#page] ?? 0;
    const end = this.#starts[this.#page + 1] ?? entries.length;
    show(start, end);
    this.#foot.toggleAttribute('data-single', this.#starts.length === 1);
    setText(this.#label, this.#foot.dataset['count'] === 'entries'
      ? t('holo.entries', { from: start + 1, to: end, count: entries.length })
      : t('holo.page', { page: this.#page + 1, count: this.#starts.length }));
  }

  /** At most once per frame, and never from inside the notice of a size. */
  #plan(): void {
    if (this.#planned) return;
    this.#planned = true;
    requestAnimationFrame(() => {
      this.fit();
    });
  }

  #turnTo(page: number): void {
    this.#page = page;
    this.fit();
  }
}

/** Every list with arrows in the windows of the page. */
export function wirePagers(root: ParentNode = document): HoloPager[] {
  return [...root.querySelectorAll<HTMLElement>('.holo-pager')].map((foot) => new HoloPager(foot));
}
