/**
 * @vitest-environment jsdom
 * @vitest-environment-options { "url": "http://localhost/sandbox/starship-sandbox.html" }
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { byId } from '../../js/modules/ui/dom.ts';
import { RoundMenu } from '../../sandbox/menu/round-menu.ts';
import { SandboxPage } from '../../sandbox/sandbox-page.ts';

const LOOK = 'star-eater-sandbox-look-v1';
const state = (): string | undefined => document.querySelector<HTMLElement>('.sb-menu')?.dataset['state'];
const hub = (): HTMLButtonElement => {
  const button = document.querySelector<HTMLButtonElement>('.menu-hub');
  if (button === null) throw new Error('No hub');
  return button;
};
const segment = (name: string): SVGElement => {
  const found = document.querySelector<SVGElement>(`.menu-segment[aria-label="${name}"]`);
  if (found === null) throw new Error(`No segment ${name}`);
  return found;
};
const press = (target: Element, touch = false): Event => {
  target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: touch ? 'touch' : 'mouse' }));
  const click = new MouseEvent('click', { bubbles: true, cancelable: true });
  target.dispatchEvent(click);
  return click;
};
const key = (target: EventTarget, name: string): void => { target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })); };

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(LOOK, 'modern');
  window.history.replaceState(null, '', '/sandbox/starship-sandbox.html');
  document.body.innerHTML = '<main id="rest"></main>';
  vi.stubGlobal('ResizeObserver', class { observe(): void { this.disconnect(); } disconnect(): void { return undefined; } });
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn() }));
});

describe('the round menu of the sandbox', () => {
  it('starts as a hub in the corner, opens the pages, and a page opens its parts', () => {
    const pick = vi.fn();
    const menu = new RoundMenu('ship', localStorage, pick);
    expect(state()).toBe('closed');
    hub().click();
    expect(state()).toBe('open');
    expect([...document.querySelectorAll('.menu-segment')].map((one) => one.getAttribute('aria-label'))).toEqual(['Ship', 'Bosses and enemies', 'Survival difficulty', 'Sounds']);
    expect(byId('rest', HTMLElement).inert).toBe(true);
    press(segment('Ship'));
    expect(segment('Ship').getAttribute('aria-expanded')).toBe('true');
    press(segment('Flight'));
    expect(pick).toHaveBeenCalledExactlyOnceWith('flight');
    menu.mark('flight');
    expect(state()).toBe('mini');
    expect(byId('rest', HTMLElement).inert).toBe(false);
    hub().click();
    expect(state()).toBe('open');
    expect(segment('Flight').getAttribute('aria-current')).toBe('true');
  });

  it('leads to the parts of the other pages by a link', () => {
    const pick = vi.fn();
    new RoundMenu('ship', localStorage, pick);
    hub().click();
    press(segment('Sounds'));
    expect(segment('Weapons').getAttribute('href')).toBe('./sounds.html#weapons');
    expect(press(segment('Weapons')).defaultPrevented).toBe(false);
    expect(pick).not.toHaveBeenCalled();
  });

  it('tells the name of a part with the first tap of a finger and opens it with the second', () => {
    const pick = vi.fn();
    new RoundMenu('ship', localStorage, pick);
    hub().click();
    press(segment('Ship'), true);
    expect(segment('Ship').classList.contains('is-named')).toBe(true);
    expect(press(segment('Test'), true).defaultPrevented).toBe(true);
    expect(segment('Test').classList.contains('is-named')).toBe(true);
    expect(pick).not.toHaveBeenCalled();
    press(segment('Test'), true);
    expect(pick).toHaveBeenCalledExactlyOnceWith('test');
  });

  it('goes round with the arrow keys, which then do not fly the ship, and closes with Escape', () => {
    const flies = vi.fn();
    window.addEventListener('keydown', flies);
    new RoundMenu('ship', localStorage, vi.fn());
    hub().click();
    segment('Ship').focus();
    key(segment('Ship'), 'ArrowLeft');
    expect(document.activeElement).toBe(segment('Sounds'));
    key(segment('Sounds'), 'Enter');
    expect(segment('Sounds').getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(segment('Sounds'));
    expect(flies).not.toHaveBeenCalled();
    key(segment('Sounds'), 'Escape');
    expect(state()).toBe('closed');
    expect(document.activeElement).toBe(hub());
    window.removeEventListener('keydown', flies);
  });

  it('closes with a press beside it', () => {
    new RoundMenu('ship', localStorage, vi.fn());
    hub().click();
    press(document.querySelector('.menu-shade') ?? document.body);
    expect(state()).toBe('closed');
  });

  it('follows the style on show and remembers it for the other pages', () => {
    const menu = new RoundMenu('ship', localStorage, vi.fn());
    expect(menu.look).toBe('modern');
    hub().click();
    press(segment('Ship'));
    menu.show('futuristic');
    expect(document.querySelector<HTMLElement>('.sb-menu')?.dataset['look']).toBe('futuristic');
    expect(document.querySelectorAll('.menu-plate')).toHaveLength(4 + 6 + 1);
    expect(localStorage.getItem(LOOK)).toBe('futuristic');
  });
});

describe('a page of the sandbox', () => {
  const part = (id: string, beside = ''): string => `<section class="sb-group" id="part-${id}" data-part="${id}" data-beside="${beside}" hidden></section>`;
  const shown = (): string[] => [...document.querySelectorAll<HTMLElement>('[data-part]')].filter(({ hidden }) => !hidden).map(({ id }) => id);
  const page = (): void => {
    document.body.innerHTML = `<aside id="sidebar" hidden><h2 id="part-title" tabindex="-1"></h2><div id="cards">${part('strength')}${part('chart', 'strength score')}${part('copy')}</div></aside>`;
  };

  it('starts with its arena alone, or with its first part', () => {
    page();
    new SandboxPage('difficulty', byId('cards', HTMLElement), true);
    expect(byId('sidebar', HTMLElement).hidden).toBe(true);
    page();
    new SandboxPage('difficulty', byId('cards', HTMLElement), false);
    expect(byId('sidebar', HTMLElement).hidden).toBe(false);
    expect(byId('part-title', HTMLElement).textContent).toBe('Strength of a level');
    expect(shown()).toEqual(['part-strength', 'part-chart']);
  });

  it('opens the part in its address, and keeps the part on show there', () => {
    page();
    window.history.replaceState(null, '', '#copy');
    new SandboxPage('difficulty', byId('cards', HTMLElement), true);
    expect(shown()).toEqual(['part-copy']);
    expect(state()).toBe('mini');
    hub().click();
    press(segment('Chart'));
    expect(shown()).toEqual(['part-chart']);
    expect(window.location.hash).toBe('#chart');
    expect(document.activeElement).toBe(byId('part-title', HTMLElement));
  });
});
