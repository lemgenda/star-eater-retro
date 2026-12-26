/**
 * @vitest-environment jsdom
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import axe from 'axe-core';
import { beforeEach, describe, expect, it } from 'vitest';
import { PAGES, TOOL_PAGES } from '../../tooling/pages.ts';
import { applyStaticText } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { installDialogs } from '../helpers/dom-doubles.ts';

// WCAG 2.2 A and AA rules plus axe best practices. Colour contrast needs a
// real layout engine, which jsdom lacks; the full-project-validation skill
// runs it in a browser.
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const RULES = { 'color-contrast': { enabled: false } };

function load(page: string): void {
  const html = readFileSync(join(process.cwd(), page), 'utf8');
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  document.documentElement.innerHTML = parsed.documentElement.innerHTML;
  document.documentElement.lang = parsed.documentElement.lang;
}

async function violations(): Promise<string[]> {
  const result = await axe.run(document, { runOnly: { type: 'tag', values: TAGS }, rules: RULES });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

beforeEach(() => {
  installDialogs();
});

describe('accessibility (axe-core)', () => {
  it.each([...Object.values(PAGES), ...Object.values(TOOL_PAGES)].filter((page) => page !== 'index.html'))('%s has no violations', async (page) => {
    load(page);
    expect(await violations()).toEqual([]);
  }, 30_000);

  it.each(['en', 'hr'] as const)('every game dialog has no violations (%s)', async (locale) => {
    load('index.html');
    setLocale(locale);
    applyStaticText();
    // Open every dialog at once so one run sees all of their content.
    for (const dialog of document.querySelectorAll('dialog')) dialog.showModal();
    expect(document.querySelectorAll('dialog[open]').length).toBeGreaterThan(20);
    expect(await violations()).toEqual([]);
  }, 30_000);
});

describe('ready pilot navigation', () => {
  it('opens both manual links in a safe new tab', () => {
    load('index.html');
    const links = [...document.querySelectorAll('a[href="manual.html"]')];
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')?.split(/\s+/)).toContain('noopener');
    }
  });

  it('opens every link to another page in a safe new tab, so that no run or form is lost', () => {
    load('index.html');
    const links = [...document.querySelectorAll('a[href$=".html"]')];
    expect(links.map((link) => link.getAttribute('href'))).toEqual(expect.arrayContaining(['legal.html', TOOL_PAGES.sandbox]));
    for (const link of links) {
      expect(link.getAttribute('target'), link.outerHTML).toBe('_blank');
      expect(link.getAttribute('rel')?.split(/\s+/), link.outerHTML).toContain('noopener');
    }
  });

  it('shows the sandbox to staff only, after their second factor', () => {
    load('index.html');
    const link = document.querySelector('#staff-sandbox');
    expect(link?.closest('[hidden]')?.id).toBe('staff-tools');
    expect(link?.closest('dialog')?.id).toBe('dlg-staff');
  });

  it('keeps the start-screen actions in the requested groups', () => {
    load('index.html');
    const intro = document.querySelector('#intro-form');
    const idsIn = (row: string): string[] =>
      [...(intro?.querySelectorAll(`${row} .icon-action`) ?? [])].map((control) => control.id || (control.getAttribute('href') ?? ''));
    expect(idsIn('.intro-head')).toEqual(['intro-profile', 'intro-register', 'intro-signin', 'intro-signout']);
    expect(idsIn('.intro-modes')).toEqual([
      'intro-start',
      'intro-endless',
      'intro-new-endless',
      'intro-continue-campaign',
      'intro-continue-endless',
      'intro-load',
    ]);
    expect(idsIn('.intro-tools > .intro-tool-row')).toEqual(['intro-settings', 'intro-staff', 'intro-hangar']);
    expect(idsIn('.intro-tools > .intro-reference-row')).toEqual(['intro-rules', 'manual.html', 'intro-scores']);
  });
});

describe('screen reader announcements', () => {
  // `<output>` is an implicit polite live region (role status). The HUD
  // values change many times a second in play, so they stay silent and the
  // `#announcer` region speaks the events a player must know about.
  it('the HUD values are not live regions; the announcer is the one voice in play', () => {
    load('index.html');
    const hud = [...document.querySelectorAll('.hud output, .hud [role="status"], .hud [aria-live]')];
    expect(hud.length).toBeGreaterThan(5);
    for (const el of hud) expect(el.getAttribute('aria-live'), el.id).toBe('off');
    const voices = [...document.querySelectorAll('main [aria-live]:not([aria-live="off"]), main [role="status"]:not([aria-live="off"]), main output:not([aria-live="off"])')];
    expect(voices.map((el) => el.id)).toEqual(['announcer']);
  });
});
