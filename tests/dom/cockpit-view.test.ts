/**
 * @vitest-environment jsdom
 *
 * The cockpit around the start screen, and the start window in it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CockpitView } from '../../js/modules/ui/cockpit/cockpit-view.ts';
import { showLamps } from '../../js/modules/ui/cockpit/console-lamps.ts';
import { StartWindow } from '../../js/modules/ui/cockpit/start-window.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';

const intro = (): HTMLDialogElement => byId('dlg-intro', HTMLDialogElement);
const button = (id: string): HTMLButtonElement => byId(id, HTMLButtonElement);
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function resize(width: number, height: number): void {
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(width);
  vi.stubGlobal('innerHeight', height);
  window.dispatchEvent(new Event('resize'));
}

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
  document.body.dataset['style'] = 'modern';
  const context = { fillRect: vi.fn(), putImageData: vi.fn(), fillStyle: '' } as unknown as CanvasRenderingContext2D;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
  vi.stubGlobal('ImageData', vi.fn());
  intro().showModal();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('CockpitView', () => {
  it('places the buttons on a desktop, a phone, and in a list where there is no room', () => {
    resize(1366, 768);
    new CockpitView(intro());
    expect(intro().dataset['view']).toBe('desk');
    expect(button('intro-start').style.left).toMatch(/px$/u);
    resize(844, 390);
    expect(intro().dataset['view']).toBe('phone');
    expect(button('intro-start').style.width).toBe('44px');
    resize(390, 844);
    expect(intro().dataset['view']).toBe('list');
    expect(button('intro-start').hasAttribute('style')).toBe(false);
  });

  it('puts one switch over every mode, on for the two that can be played', () => {
    resize(1366, 768);
    new CockpitView(intro());
    const toggles = [...intro().querySelectorAll<HTMLElement>('.cockpit-picture > .console-toggle')];
    expect(toggles.map((toggle) => toggle.dataset['on'])).toEqual(['true', 'true', 'false', 'false', 'false', 'false', 'false']);
  });

  it('closes the player row up when the profile button goes, and fills the rest', async () => {
    resize(1366, 768);
    button('intro-profile').hidden = false;
    new CockpitView(intro());
    const first = button('intro-profile').style.left;
    const lamps = (): number => intro().querySelectorAll('.filler-lamps > span').length;
    const before = lamps();
    button('intro-profile').hidden = true;
    await settle();
    expect(button('intro-hangar').style.left).toBe(first);
    expect(lamps()).toBeGreaterThan(before);
  });

  it('follows the style of the page and lights one side screen', async () => {
    resize(1366, 768);
    const view = new CockpitView(intro());
    view.light('map');
    const lit = (): (string | undefined)[] => [...intro().querySelectorAll<SVGElement>('.cockpit-glass')].map((node) => node.dataset['lit']);
    expect(lit().filter((value) => value === 'yes')).toHaveLength(1);
    expect(button('cockpit-map').hasAttribute('data-lit')).toBe(true);
    document.body.dataset['style'] = 'retro';
    await settle();
    expect(intro().querySelector<HTMLCanvasElement>('.cockpit-pixels')?.width).toBeGreaterThan(200);
    view.light(null);
    expect(button('cockpit-map').hasAttribute('data-lit')).toBe(false);
  });

  it.each(['retro', 'modern', 'futuristic'])('shows the logo of %s on the plate and in the front window', (style) => {
    document.body.dataset['style'] = style;
    resize(1366, 768);
    new CockpitView(intro());
    const holders = [...intro().querySelectorAll<HTMLElement>('.cockpit-plate, .cockpit-logo')];
    expect(holders).toHaveLength(2);
    for (const holder of holders) {
      const [shown, ...others] = holder.children;
      expect(others).toHaveLength(0);
      expect(holder.getAttribute('aria-hidden')).toBe('true');
      if (style === 'retro') expect(shown).toBeInstanceOf(HTMLCanvasElement);
      else expect(shown?.getAttribute('src')).toContain(`/styles/${style}/logo/logo-`);
    }
  });

  it('refuses a part of the console it does not know', () => {
    const group = intro().querySelector<HTMLElement>('[data-console="help"]');
    if (group !== null) group.dataset['console'] = 'cellar';
    expect(() => new CockpitView(intro())).toThrow('cellar');
  });
});

describe('console lamps', () => {
  const label = (): string => button('intro-endless').querySelector('.button-label')?.textContent ?? '';
  const texts = (): (boolean | string)[] => ['cockpit-offline', 'start-offline'].map((id) => byId(id, HTMLElement).hidden);

  it('lights amber for a guest, red without the server, and nothing for a player', () => {
    showLamps({ guest: true, offline: false });
    expect([button('intro-endless').dataset['lamp'], label()]).toEqual(['amber', 'Survival, needs an account']);
    expect(texts()).toEqual([true, true]);
    showLamps({ guest: true, offline: true });
    expect([button('intro-endless').dataset['lamp'], label()]).toEqual(['red', 'Survival, no connection to the server']);
    expect(texts()).toEqual([false, false]);
    showLamps({ guest: false, offline: false });
    expect([button('intro-endless').dataset['lamp'], label()]).toEqual([undefined, 'Survival']);
  });
});

describe('StartWindow', () => {
  const setup = () => {
    const lit: (string | null)[] = [];
    const window = new StartWindow(intro(), (side) => lit.push(side));
    return { window, lit };
  };
  const shown = (): string[] => ['start-pilot', 'start-map'].filter((id) => !byId(id, HTMLElement).hidden);

  it('opens on the pilot, turns to the map, closes, and opens again from a side screen', () => {
    const { window, lit } = setup();
    expect(shown()).toEqual(['start-pilot']);
    button('start-tab-map').click();
    expect(shown()).toEqual(['start-map']);
    button('start-close').click();
    expect(window.isOpen).toBe(false);
    expect(document.activeElement?.id).toBe('cockpit-map');
    expect(button('cockpit-map').getAttribute('aria-expanded')).toBe('false');
    button('cockpit-pilot').click();
    expect([window.isOpen, document.activeElement?.id]).toEqual([true, 'start-tab-pilot']);
    expect(lit).toEqual(['pilot', 'map', null, 'pilot']);
  });

  it('stays closed after a run without taking the focus', () => {
    const { window, lit } = setup();
    button('intro-start').focus();
    window.rest();
    expect([window.isOpen, document.activeElement?.id, lit.at(-1)]).toEqual([false, 'intro-start', null]);
  });

  it('changes pages with the arrow keys and closes with Escape, except in the list', () => {
    const { window } = setup();
    const press = (key: string): void => {
      button('start-tab-pilot').dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    };
    press('ArrowRight');
    expect(shown()).toEqual(['start-map']);
    press('ArrowLeft');
    expect(shown()).toEqual(['start-pilot']);
    intro().dataset['view'] = 'list';
    press('Escape');
    expect(window.isOpen).toBe(true);
    intro().dataset['view'] = 'desk';
    press('Escape');
    expect(window.isOpen).toBe(false);
  });

  it('greets by rank and name, and says when nobody is signed in', () => {
    const { window } = setup();
    window.greet({ name: '', rank: 'rookie', bestLevel: 0 });
    expect(byId('intro-title', HTMLElement).textContent).toBe('Ready, pilot?');
    expect(byId('cockpit-pilot-name', HTMLElement).textContent).toBe('Not signed in');
    window.greet({ name: 'Pero', rank: 'rookie', bestLevel: 12 });
    expect(byId('intro-title', HTMLElement).textContent).toBe('Ready, Rookie Pero?');
    expect(byId('cockpit-map-best', HTMLElement).textContent).toBe('Best level: 12');
  });

  it('shows a problem on the pilot page', () => {
    const { window } = setup();
    window.close();
    window.problem('No connection.');
    expect([window.isOpen, byId('intro-saves-error', HTMLElement).textContent]).toEqual([true, 'No connection.']);
    window.close();
    window.problem('');
    expect(window.isOpen).toBe(false);
  });
});
