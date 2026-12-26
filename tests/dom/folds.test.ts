/**
 * @vitest-environment jsdom
 */
import { beforeEach, expect, it } from 'vitest';
import { applyStaticText } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { wireFolds } from '../../js/modules/ui/folds.ts';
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

const boxes = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-fold]')];
const folds = (): (string | undefined)[] => boxes().map((box) => box.dataset['fold']);

beforeEach(() => {
  loadIndexHtml();
  setLocale('en');
});

it('folds the password, email, devices and data of the profile on a phone', () => {
  const device = screenOf(true);
  wireFolds(device.query);
  expect(folds()).toEqual(Array.from({ length: 4 }, () => 'closed'));
  const box = boxes()[0];
  const toggle = box?.querySelector('button');
  const english = toggle?.textContent;
  expect(toggle?.getAttribute('aria-expanded')).toBe('false');
  toggle?.click();
  expect([box?.dataset['fold'], toggle?.getAttribute('aria-expanded')]).toEqual(['open', 'true']);
  toggle?.click();
  expect(box?.dataset['fold']).toBe('closed');
  setLocale('hr');
  applyStaticText();
  expect(toggle?.textContent).not.toBe(english);
  device.turn(false);
  expect(folds()).toEqual(Array.from({ length: 4 }, () => 'open'));
  expect(toggle?.parentElement?.hidden).toBe(true);
});
