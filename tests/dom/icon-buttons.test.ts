/**
 * @vitest-environment jsdom
 */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { byId } from '../../js/modules/ui/dom.ts';
import { wireModalClose } from '../../js/modules/ui/modal-close.ts';
import { RETRO_ICON_SIZE, RETRO_ICONS } from '../../js/modules/ui/retro-icons.ts';
import { chooseRun } from '../../js/modules/ui/start-menu.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';

/** A dialog that asks for a decision and offers no way round it. */
const WITHOUT_CLOSE = ['dlg-perk', 'dlg-error'];

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
});

describe('icon buttons', () => {
  it('names every icon button by a label that a language change can reach', () => {
    const buttons = [...document.querySelectorAll<HTMLElement>('[data-icon]')];
    expect(buttons.length).toBeGreaterThan(15);
    for (const button of buttons) {
      expect(button.dataset['i18n'], button.outerHTML).toBeUndefined();
      expect(button.querySelector('.button-label')?.textContent, button.outerHTML).not.toBe('');
    }
  });

  it('stands on the console alone, with a Retro bitmap, a Modern vector and two Futuristic images for every icon in use', () => {
    const vectors = readdirSync(join(process.cwd(), 'assets/images/styles/modern/hud/icon-buttons'));
    const prepared = readdirSync(join(process.cwd(), 'assets/images/styles/futuristic/cockpit/buttons'));
    const iconsOf = (selector: string): Set<string> => new Set([...document.querySelectorAll<HTMLElement>(selector)].map((node) => node.dataset['icon'] ?? ''));
    const used = iconsOf('[data-icon]');
    expect(Object.keys(RETRO_ICONS).sort()).toEqual([...used].sort());
    for (const name of used) expect(vectors).toContain(`${name}.svg`);
    for (const name of iconsOf('.console-button:not([aria-disabled])')) expect(prepared).toEqual(expect.arrayContaining([`${name}.webp`, `${name}-hover.webp`]));
    for (const name of iconsOf('.console-button[aria-disabled]')) expect(prepared).toContain(`${name}-later.webp`);
    expect(document.querySelectorAll('[data-icon]:not(.console-button)')).toHaveLength(0);
  });

  it('keeps every Retro bitmap on its 16 by 16 grid', () => {
    for (const [name, rows] of Object.entries(RETRO_ICONS)) {
      expect(rows, name).toHaveLength(RETRO_ICON_SIZE);
      for (const row of rows) expect(row, name).toMatch(/^[.#]{16}$/u);
    }
  });
});

describe('dialog close button', () => {
  it('stands in every window except those that need a decision', () => {
    const windows = [...document.querySelectorAll('dialog.holo')];
    expect(windows.length).toBeGreaterThan(15);
    for (const dialog of windows) {
      expect(dialog.querySelectorAll('.holo-head > .holo-close'), dialog.id).toHaveLength(WITHOUT_CLOSE.includes(dialog.id) ? 0 : 1);
    }
  });

  it('leaves every window reachable by keyboard', () => {
    // The perk choice fills itself with buttons when it opens.
    for (const dialog of document.querySelectorAll('dialog.holo:not(#dlg-perk)')) {
      expect(dialog.querySelector('button, a[href], input, select, [tabindex="0"]'), dialog.id).not.toBeNull();
    }
  });

  it('closes its dialog like Escape, or with its own value', () => {
    wireModalClose();
    for (const [id, value] of [['dlg-pause', ''], ['dlg-import', 'no']] as const) {
      const dialog = byId(id, HTMLDialogElement);
      dialog.showModal();
      dialog.querySelector<HTMLButtonElement>('.holo-close')?.click();
      expect(dialog.open).toBe(false);
      expect(dialog.returnValue).toBe(value);
    }
  });
});

describe('start screen', () => {
  it('asks again when it was closed without a choice', async () => {
    const answers = ['', 'campaign'];
    const ask = vi.fn(() => Promise.resolve(answers.shift() ?? 'none'));
    expect(await chooseRun(ask)).toBe('campaign');
    expect(ask).toHaveBeenCalledTimes(2);
  });
});
