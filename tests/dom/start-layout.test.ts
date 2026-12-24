/**
 * @vitest-environment jsdom
 *
 * On a phone the game modes come right after the title, and the campaign map
 * and the long parts of the profile fold behind their headings; on a larger
 * screen everything keeps its place.
 */
import { beforeEach, expect, it } from 'vitest';
import { applyStaticText, byId } from '../../js/modules/ui/dom.ts';
import { wireFolds } from '../../js/modules/ui/folds.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { wireStartLayout } from '../../js/modules/ui/start-layout.ts';
import { loadIndexHtml } from '../helpers/dom-doubles.ts';

function screenOf(phone: boolean) {
  const listeners: (() => void)[] = [];
  const query = { matches: phone, addEventListener: (_type: 'change', listener: () => void) => listeners.push(listener) };
  return {
    query,
    turn: (next: boolean): void => {
      query.matches = next;
      for (const listener of listeners) listener();
    },
  };
}

const play = (): HTMLElement => byId('intro-play', HTMLElement);
const folds = (): (string | undefined)[] => [...document.querySelectorAll<HTMLElement>('[data-fold]')].map((box) => box.dataset['fold']);

beforeEach(() => {
  loadIndexHtml();
  setLocale('en');
});

it('puts the game modes first on a phone and back on a larger screen', () => {
  const device = screenOf(true);
  wireStartLayout(device.query);
  expect(play().previousElementSibling?.id).toBe('intro-head');
  device.turn(false);
  expect(play().parentElement?.id).toBe('intro-actions');
});

it('folds the map, password, email, devices and data on a phone', () => {
  const device = screenOf(true);
  wireFolds(device.query);
  expect(folds()).toEqual(Array.from({ length: 5 }, () => 'closed'));
  const map = byId('level-map', HTMLOListElement).closest<HTMLElement>('[data-fold]');
  const toggle = map?.querySelector('button');
  expect([toggle?.textContent, toggle?.getAttribute('aria-expanded')]).toEqual(['Campaign map', 'false']);
  expect(byId('level-map-h', HTMLElement).hidden).toBe(true);
  toggle?.click();
  expect([map?.dataset['fold'], toggle?.getAttribute('aria-expanded')]).toEqual(['open', 'true']);
  toggle?.click();
  expect(map?.dataset['fold']).toBe('closed');
  setLocale('hr');
  applyStaticText();
  expect(toggle?.textContent).toBe('Karta kampanje');
  device.turn(false);
  expect(folds()).toEqual(Array.from({ length: 5 }, () => 'open'));
  expect([toggle?.parentElement?.hidden, byId('level-map-h', HTMLElement).hidden]).toEqual([true, false]);
});
