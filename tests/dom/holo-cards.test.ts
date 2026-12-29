/**
 * @vitest-environment jsdom
 *
 * Pages of the holoscreen that are too high become cards, and a finger turns them.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { byId } from '../../js/modules/ui/dom.ts';
import { cardUnits, HoloCards } from '../../js/modules/ui/holo/holo-cards.ts';
import { wirePagers } from '../../js/modules/ui/holo/holo-pager.ts';
import { HoloPages } from '../../js/modules/ui/holo/holo-pages.ts';
import { wireCards } from '../../js/modules/ui/holo/holo-swipe.ts';
import { wipe } from '../../js/modules/ui/holo/wipe.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';

const ROOM = 100;
const slid = vi.fn<Element['animate']>();
/** Every row, text and heading is 30 high; a box is as high as what it shows. */
const highOf = (node: Element): number => {
  if (!(node instanceof HTMLElement) || node.hidden || node.hasAttribute('data-off-card')) return 0;
  if (node.closest('[hidden]') !== null) return 0;
  if (node.childElementCount === 0 || node.matches('.holo-row')) return node.matches('[role="alert"], [role="status"]') ? 0 : 30;
  return [...node.children].reduce((sum, child) => sum + highOf(child), 0);
};
const frame = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5));

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
  vi.stubGlobal('ResizeObserver', class { observe(): void { /* Sizes never change here. */ } });
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => setTimeout(run, 0));
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function high(this: HTMLElement) { return highOf(this); });
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function high(this: Element) { return highOf(this); });
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function high(this: Element) {
    return this.closest('[hidden]') === null && this.closest('dialog')?.open === true ? ROOM : 0;
  });
  Element.prototype.scrollTo = () => undefined;
  Element.prototype.animate = slid;
  slid.mockClear();
});

afterEach(() => {
  document.body.classList.remove('reduced-motion');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** The first page of the profile, with rows of our own. */
function open(html: string) {
  const dialog = byId('dlg-profile', HTMLDialogElement);
  const page = byId('profile-page', HTMLElement);
  const body = page.querySelector<HTMLElement>('.holo-body');
  if (body === null) throw new Error('The profile has no body');
  body.innerHTML = html;
  dialog.showModal();
  const shown = (): string => [...body.querySelectorAll('[data-n]')].filter((row) => row.closest('[data-off-card]') === null).map((row) => row.getAttribute('data-n')).join('');
  const label = (): string => (dialog.querySelector<HTMLElement>('.holo-cards')?.hidden === true ? 'none' : dialog.querySelector('.holo-cards .holo-count')?.textContent ?? '');
  return { dialog, page, body, shown, label };
}
const rows = (from: number, to: number): string => Array.from({ length: to - from + 1 }, (_, i) => `<p class="holo-row" data-n="${String(from + i)}"><input></p>`).join('');

describe('cards of a page', () => {
  it('shows a windowful at a time, with arrows that go round', () => {
    const { dialog, shown, label } = open(rows(1, 7));
    const cards = new HoloCards(dialog);
    cards.fit();
    expect([shown(), label()]).toEqual(['123', '1 / 3']);
    const press = (way: string): void => { dialog.querySelector<HTMLButtonElement>(`.holo-cards [data-turn="${way}"]`)?.click(); };
    press('next');
    press('next');
    expect([shown(), label()]).toEqual(['7', '3 / 3']);
    press('next');
    expect(shown()).toBe('123');
    press('previous');
    expect(shown()).toBe('7');
  });

  it('has its arrows in the head of every window', () => {
    wireCards(wirePagers());
    const windows = [...document.querySelectorAll('dialog.holo')];
    expect(windows.filter((dialog) => dialog.querySelectorAll('.holo-head > .holo-cards').length !== 1).map((dialog) => dialog.id)).toEqual([]);
  });

  it('leaves a page that fits, and one with a list of its own, as they are', () => {
    const { dialog, shown, label } = open(rows(1, 3));
    const cards = new HoloCards(dialog);
    cards.fit();
    expect([shown(), label()]).toEqual(['123', 'none']);
    const pages = new HoloPages(dialog);
    pages.show('profile-badges');
    byId('stats-badges', HTMLElement).innerHTML = '<li></li>'.repeat(9);
    cards.fit();
    expect([label(), dialog.querySelectorAll('#profile-badges [data-off-card]').length]).toEqual(['none', 0]);
  });

  it('opens boxes that would leave half a card empty, keeps a heading with its text and a message on every card', () => {
    const { body } = open(`<p role="status">Saved</p><div>${rows(1, 2)}<h3 data-n="3">Title</h3><p data-n="4">Text</p></div><p data-n="5" hidden></p>`);
    expect(cardUnits(body, ROOM).map((unit) => unit.map((part) => part.dataset['n']).join(''))).toEqual(['1', '2', '34']);
    const { body: small } = open(`<div>${rows(1, 1)}</div>`);
    expect(cardUnits(small, ROOM)).toHaveLength(1);
  });

  it('counts the padding of the page when it opens a box', () => {
    const { dialog, body, shown } = open(`<div>${rows(1, 3)}</div>`);
    body.style.padding = '10px';
    vi.spyOn(body, 'scrollHeight', 'get').mockImplementation(() => highOf(body) + 20);
    new HoloCards(dialog).fit();
    expect(shown()).toBe('12');
  });

  it('never touches what the page itself hides, and follows it when it changes', async () => {
    const { dialog, body, shown, label } = open(rows(1, 5));
    new HoloCards(dialog).fit();
    expect(label()).toBe('1 / 2');
    for (const row of [...body.children].slice(3)) row.setAttribute('hidden', '');
    await frame();
    await frame();
    expect([label(), body.querySelectorAll('[hidden]').length, body.querySelectorAll('[data-off-card]').length]).toEqual(['none', 2, 0]);
    expect(shown()).toBe('12345');
  });

  it('stands still while the player types into one row', () => {
    const { dialog, body, label } = open(rows(1, 7));
    const cards = new HoloCards(dialog);
    cards.fit();
    cards.turn(1);
    dialog.setAttribute('data-typing', '');
    body.innerHTML = rows(1, 1);
    cards.fit();
    expect(label()).toBe('2 / 3');
    dialog.removeAttribute('data-typing');
    cards.fit();
    expect(label()).toBe('none');
  });

  it('brings the card of a field that is missing or gets the focus', () => {
    const { dialog, body, shown } = open(rows(1, 7));
    new HoloCards(dialog).fit();
    const fields = body.querySelectorAll('input');
    fields[6]?.dispatchEvent(new Event('invalid'));
    expect(shown()).toBe('7');
    fields[3]?.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(shown()).toBe('456');
  });
});

describe('a finger over a window', () => {
  it('counts only a long, level wipe', () => {
    expect([wipe(-80, 10), wipe(80, -10), wipe(-40, 0), wipe(-80, 60)]).toEqual([1, -1, null, null]);
  });

  const touch = (target: Element, type: string, x: number): void => {
    const point = { clientX: x, clientY: 50 };
    target.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { touches: [point], changedTouches: [point] }));
  };
  const swipe = (target: Element, dx: number): void => {
    touch(target, 'touchstart', 200);
    touch(target, 'touchend', 200 + dx);
  };

  it('turns the cards, then goes on to the next tab, and back', async () => {
    const { dialog, body, shown } = open(rows(1, 5));
    wireCards(wirePagers());
    new HoloPages(dialog);
    await frame();
    swipe(body, -90);
    expect(shown()).toBe('45');
    expect(slid).toHaveBeenCalledOnce();
    document.body.classList.add('reduced-motion');
    swipe(body, -90);
    expect(slid).toHaveBeenCalledOnce();
    expect(byId('profile-stats', HTMLElement).hidden).toBe(false);
    swipe(byId('profile-stats', HTMLElement), 90);
    expect(byId('profile-page', HTMLElement).hidden).toBe(false);
  });

  it('leaves a slider and a step inside a tab alone', async () => {
    const { dialog, body } = open('<p class="holo-row"><input type="range"></p>');
    wireCards(wirePagers());
    const pages = new HoloPages(dialog);
    await frame();
    const slider = body.querySelector('input');
    if (slider === null) throw new Error('No slider');
    swipe(slider, -90);
    expect(byId('profile-page', HTMLElement).hidden).toBe(false);
    pages.show('password-page');
    swipe(byId('password-page', HTMLElement), -90);
    expect(byId('password-page', HTMLElement).hidden).toBe(false);
  });
});
