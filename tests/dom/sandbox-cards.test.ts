/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { byId } from '../../js/modules/ui/dom.ts';
import { Cards } from '../../sandbox/cards.ts';

const ROW = 40;
const OFF = '[data-off-card]';
let resize = (): void => undefined;

/** Rows of 40 px on a host of 100 px, so two fit a card; jsdom lays nothing out. */
function measure(host: HTMLElement): void {
  Object.defineProperty(host, 'clientHeight', { value: 100 });
  Object.defineProperty(host, 'scrollHeight', { get: () => [...host.querySelectorAll('.row')].filter((row) => row.closest(`${OFF}, [hidden]`) === null).length * ROW });
}

const shown = (): string[] => [...document.querySelectorAll('.row')].filter((row) => row.closest(`${OFF}, [hidden]`) === null).map(({ id }) => id);
const label = (): string => document.querySelector('.sb-turn span')?.textContent ?? '';
const arrow = (name: string): HTMLButtonElement => {
  const found = document.querySelector<HTMLButtonElement>(`.sb-turn [aria-label="${name}"]`);
  if (found === null) throw new Error(name);
  return found;
};
function wipe(host: HTMLElement, dx: number): void {
  const touch = (x: number): object => ({ identifier: 1, clientX: x, clientY: 50 });
  const send = (type: string, x: number): void => {
    host.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { touches: type === 'touchend' ? [] : [touch(x)], changedTouches: [touch(x)] }));
  };
  send('touchstart', 200);
  send('touchend', 200 + dx);
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { resize = callback; }
    observe(): void { /* The test calls it. */ }
  });
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('requestAnimationFrame', (callback: () => void) => { callback(); return 1; });
  document.body.innerHTML = `<div id="host" style="overflow-y: hidden">
    <section class="sb-group" id="one"><h2>One</h2><div class="row" id="a"></div><p class="sb-hint" id="hint"></p><div class="row" id="b"><input id="field"></div><div class="row" id="c"></div></section>
    <details class="sb-group" id="two"><summary>Two</summary><div class="row" id="d"></div><div class="row" id="e" hidden></div></details>
  </div>`;
  measure(byId('host', HTMLElement));
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('the cards of the sandbox', () => {
  it('cuts the rows into cards, each with the heading of its group', () => {
    new Cards(byId('host', HTMLElement));
    expect(shown()).toEqual(['a', 'b']);
    expect(label()).toBe('1 of 2');
    expect(byId('two', HTMLElement).matches(OFF)).toBe(true);
    arrow('Next card').click();
    expect(shown()).toEqual(['c', 'd']);
    expect(byId('one', HTMLElement).matches(OFF)).toBe(false);
    expect(byId('two', HTMLDetailsElement).open).toBe(true);
    expect(arrow('Next card').disabled).toBe(true);
    expect(arrow('Previous card').disabled).toBe(false);
  });

  it('keeps a hint with the row it explains', () => {
    new Cards(byId('host', HTMLElement));
    expect(byId('hint', HTMLElement).matches(OFF)).toBe(false);
    arrow('Next card').click();
    expect(byId('hint', HTMLElement).matches(OFF)).toBe(true);
  });

  it('leaves everything on the page where the page scrolls', () => {
    byId('host', HTMLElement).style.overflowY = 'auto';
    new Cards(byId('host', HTMLElement));
    expect(shown()).toEqual(['a', 'b', 'c', 'd']);
    expect(document.querySelector<HTMLElement>('.sb-turn')?.hidden).toBe(true);
  });

  it('puts all rows back when the screen gets room, and cuts anew when it loses it', () => {
    const host = byId('host', HTMLElement);
    new Cards(host);
    host.style.overflowY = 'auto';
    resize();
    expect(document.querySelectorAll(OFF)).toHaveLength(0);
    host.style.overflowY = 'hidden';
    resize();
    expect(shown()).toEqual(['a', 'b']);
  });

  it('turns with a wipe and goes on beyond the ends', () => {
    const beyond = vi.fn(() => true);
    const host = byId('host', HTMLElement);
    new Cards(host, beyond);
    wipe(host, -120);
    expect(label()).toBe('2 of 2');
    expect(beyond).not.toHaveBeenCalledWith(1, true);
    wipe(host, -120);
    expect(beyond).toHaveBeenCalledWith(1, true);
    wipe(host, 120);
    wipe(host, 120);
    expect(beyond).toHaveBeenCalledWith(-1, true);
  });

  it('shows the card of a control the keyboard reaches', () => {
    const cards = new Cards(byId('host', HTMLElement));
    cards.open('last');
    expect(label()).toBe('2 of 2');
    byId('field', HTMLInputElement).focus();
    expect(label()).toBe('1 of 2');
  });

  it('counts a row that comes on show', async () => {
    new Cards(byId('host', HTMLElement));
    byId('e', HTMLElement).hidden = false;
    await Promise.resolve();
    expect(label()).toBe('1 of 3');
  });
});
