/**
 * @vitest-environment jsdom
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { stringsEn } from '../../js/modules/ui/strings-en.ts';

it('the text written into the page is the English text of the game', () => {
  const page = new DOMParser().parseFromString(readFileSync(resolve(import.meta.dirname, '../../index.html'), 'utf8'), 'text/html');
  const strings: Readonly<Record<string, string>> = stringsEn;
  const elements = [...page.querySelectorAll<HTMLElement>('[data-i18n]')];
  expect(elements.length).toBeGreaterThan(100);
  const other = elements.filter((e) => e.textContent.trim() !== strings[e.getAttribute('data-i18n') ?? '']).map((e) => e.getAttribute('data-i18n'));
  expect(other).toEqual([]);
});
