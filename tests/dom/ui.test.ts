/**
 * @vitest-environment jsdom
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../js/modules/core/event-bus.ts';
import { Announcer } from '../../js/modules/ui/announcer.ts';
import { MissingElementError, applyStaticText, byId } from '../../js/modules/ui/dom.ts';
import { Hud } from '../../js/modules/ui/hud.ts';
import { SettingsModal } from '../../js/modules/ui/settings-modal.ts';
import { defaultSettings } from '../../js/modules/persistence/settings.ts';
import { isStringKey, setLocale } from '../../js/modules/ui/i18n.ts';
import type { GameEvents } from '../../js/modules/world/events.ts';
import { newWorld } from '../helpers/world.ts';

// Vitest runs from the project root; jsdom gives modules an http: import.meta.url.
const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');

const DEVICE = { keys: true, touch: true };

beforeEach(() => {
  document.documentElement.innerHTML = new DOMParser().parseFromString(html, 'text/html').documentElement.innerHTML;
  setLocale('en');
});

afterEach(() => {
  vi.useRealTimers();
});

describe('index.html', () => {
  it('only references string keys that exist', () => {
    const keys = [...document.querySelectorAll<HTMLElement>('[data-i18n]')].map((n) => n.dataset['i18n'] ?? '');
    const labels = [...document.querySelectorAll<HTMLElement>('[data-i18n-label]')].map((n) => n.dataset['i18nLabel'] ?? '');
    expect(keys.length).toBeGreaterThan(20);
    for (const key of [...keys, ...labels]) expect(isStringKey(key), key).toBe(true);
  });

  it('labels every form control and names every button', () => {
    for (const input of document.querySelectorAll('input, select')) {
      const labelled = input.id !== '' && document.querySelector(`label[for="${input.id}"]`) !== null;
      expect(labelled || input.closest('label') !== null, input.id).toBe(true);
    }
    for (const button of document.querySelectorAll('button')) {
      const name = (button.getAttribute('aria-label') ?? button.textContent).trim();
      expect(name, button.outerHTML).not.toBe('');
    }
  });

  it('renders only one key control for Pause, Warp and Mute', () => {
    const settings = defaultSettings();
    const modal = new SettingsModal({ get: () => settings, change: () => undefined, admin: () => true, device: DEVICE });
    modal.render();
    const rows = [...byId('keys-body', HTMLElement).querySelectorAll('tr')];
    const buttonsFor = (action: string): number =>
      rows.find((row) => row.querySelector('th')?.textContent === action)?.querySelectorAll('button.key-slot').length ?? 0;
    expect(buttonsFor('Pause')).toBe(1);
    expect(buttonsFor('Warp (admin)')).toBe(1);
    expect(buttonsFor('Mute')).toBe(1);
    expect(buttonsFor('Main thruster')).toBe(2);
    expect(buttonsFor('Brake thrusters')).toBe(2);
    expect(buttonsFor('Steer left')).toBe(2);
    expect(buttonsFor('Steer right')).toBe(2);
  });

  it('has unique ids, a skip link, one h1 and alt text on images', () => {
    const ids = [...document.querySelectorAll('[id]')].map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(document.querySelector('a.skip-link[href="#game"]')).not.toBeNull();
    expect(document.querySelectorAll('h1')).toHaveLength(1);
    for (const img of document.querySelectorAll('img')) expect(img.hasAttribute('alt')).toBe(true);
  });

  it('has no inline scripts, styles or event handlers', () => {
    expect(document.querySelectorAll('style, [style]')).toHaveLength(0);
    for (const script of document.querySelectorAll('script')) expect(script.getAttribute('src')).not.toBeNull();
    for (const node of document.querySelectorAll('*')) {
      for (const attr of node.getAttributeNames()) expect(attr.startsWith('on'), attr).toBe(false);
    }
  });
});

describe('static text', () => {
  it('localises text and labels, and switches language', () => {
    applyStaticText();
    const pause = byId('btn-pause', HTMLButtonElement);
    expect(pause.getAttribute('aria-label')).toBe('Pause');
    setLocale('hr');
    applyStaticText();
    expect(pause.getAttribute('aria-label')).not.toBe('Pause');
    expect(document.querySelector('[data-i18n="nav.skip"]')?.textContent).toBe('Preskoči na igru');
  });

  it('points the manual and specification links at the page in the chosen language', () => {
    const hrefs = (): string[] =>
      [...document.querySelectorAll<HTMLAnchorElement>('a[data-i18n-href]')].map((a) => a.getAttribute('href') ?? '');
    applyStaticText();
    expect(hrefs()).toEqual(['manual.html', 'src/docs/game-spec.html', 'manual.html', 'src/docs/game-spec.html', 'legal.html', 'legal.html', 'legal.html']);
    setLocale('hr');
    applyStaticText();
    expect(hrefs()).toEqual(['manual-hr.html', 'src/docs/game-spec-hr.html', 'manual-hr.html', 'src/docs/game-spec-hr.html', 'legal-hr.html', 'legal-hr.html', 'legal-hr.html']);
    for (const href of [...hrefs(), 'manual.html', 'src/docs/game-spec.html', 'legal.html']) {
      expect(existsSync(join(process.cwd(), href)), href).toBe(true);
    }
  });

    it('throws a typed error for a missing element', () => {
    expect(() => byId('nope', HTMLElement)).toThrow(MissingElementError);
    expect(() => byId('arena', HTMLButtonElement)).toThrow(MissingElementError);
  });
});

describe('Hud', () => {
  it('shows score, level, lives and the star goal', () => {
    const hud = new Hud();
    const world = newWorld();
    world.run.score = 42;
    world.run.progress = 3;
    hud.update(world);
    expect(byId('hud-score', HTMLOutputElement).textContent).toBe('42');
    expect(byId('hud-level', HTMLOutputElement).textContent).toBe('1');
    expect(byId('hud-lives', HTMLOutputElement).textContent).toBe('3');
    expect(byId('hud-stars', HTMLOutputElement).textContent).toBe('3 / 10');
    expect(byId('boss-bar-wrap', HTMLElement).hidden).toBe(true);
    expect(byId('power-shield', HTMLElement).dataset['status']).toBe('locked');
  });

  it('gives the slotted lives and star images their live count', () => {
    const hud = new Hud();
    const pips = (id: string): string => byId(id, HTMLElement).style.getPropertyValue('--pips');
    const world = newWorld();
    world.run.progress = 3;
    hud.update(world);
    expect(pips('hud-lives-item')).toBe('3');
    expect(pips('hud-stars-item')).toBe('3');
    world.player.lives = 2;
    world.run.progress = 10;
    hud.update(world);
    expect(pips('hud-lives-item')).toBe('2');
    expect(pips('hud-stars-item')).toBe('10');
  });

  it('shows whole shield numbers when mastery gives the pool a fractional maximum', () => {
    const hud = new Hud();
    const world = newWorld();
    world.player.health = { shield: 163.06314578584983, shieldMax: 163.06314578584983, shieldRegen: 2, hull: 82, hullMax: 100, contactGrace: 0 };
    hud.update(world);
    expect(byId('hud-shield', HTMLOutputElement).textContent).toBe('164 / 164');
    expect(byId('hud-shield-meter', HTMLMeterElement).max).toBe(164);
    expect(byId('hud-hull', HTMLOutputElement).textContent).toBe('82 / 100');
  });

  it('shows the boss bar as a percentage on boss levels', () => {
    const hud = new Hud();
    const world = newWorld({ startLevel: 15 });
    const boss = world.bosses[0];
    if (boss === undefined) throw new Error('expected a boss');
    boss.hp = boss.maxHp / 2;
    hud.update(world);
    expect(byId('boss-bar-wrap', HTMLElement).hidden).toBe(false);
    expect(byId('boss-bar', HTMLProgressElement).value).toBe(50);
    expect(byId('boss-hp-text', HTMLElement).textContent).toContain('50%');
  });
});

describe('Announcer', () => {
  it('speaks game events at most once per 500 ms, in order', () => {
    vi.useFakeTimers();
    const region = byId('announcer', HTMLElement);
    const announcer = new Announcer(region);
    const events = new EventBus<GameEvents>();
    const off = announcer.connect(events);
    events.emit('level:started', { level: 4, isBoss: false, mission: null });
    events.emit('player:hit', { livesLeft: 2, source: 'beam', hullDestroyed: false });
    expect(region.textContent).toContain('4');
    vi.advanceTimersByTime(499);
    expect(region.textContent).toContain('4');
    vi.advanceTimersByTime(1);
    expect(region.textContent).toContain('2');
    off();
    events.emit('game:over', { score: 1, level: 1, canContinue: false });
    vi.advanceTimersByTime(1000);
    expect(region.textContent).toContain('2');
  });
});
