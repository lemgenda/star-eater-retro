/**
 * @vitest-environment jsdom
 */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { byId } from '../../js/modules/ui/dom.ts';
import { wireModalClose } from '../../js/modules/ui/modal-close.ts';
import { FRAME, paintRetroIcons } from '../../js/modules/ui/retro-icon-buttons.ts';
import { RETRO_ICON_SIZE, RETRO_ICONS } from '../../js/modules/ui/retro-icons.ts';
import { chooseRun } from '../../js/modules/ui/start-menu.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';

/** A dialog that asks for a decision and offers no way round it. */
const WITHOUT_CLOSE = ['dlg-perk', 'dlg-error'];
/** A button of a window; those on the console are painted by the cockpit. */
const WINDOW_BUTTON = '[data-icon]:not(.console-button)';

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('icon buttons', () => {
  it('names every icon button by a label that a language change can reach', () => {
    const buttons = [...document.querySelectorAll<HTMLElement>('[data-icon]')];
    expect(buttons.length).toBeGreaterThan(40);
    for (const button of buttons) {
      expect(button.dataset['i18n'], button.outerHTML).toBeUndefined();
      expect(button.querySelector('.button-label')?.textContent, button.outerHTML).not.toBe('');
    }
  });

  it('has a Retro bitmap, a Modern vector and two Futuristic images for every icon in use', () => {
    const vectors = readdirSync(join(process.cwd(), 'assets/images/styles/modern/hud/icon-buttons'));
    const images = readdirSync(join(process.cwd(), 'assets/images/styles/futuristic/hud/icon-buttons'));
    const prepared = readdirSync(join(process.cwd(), 'assets/images/styles/futuristic/cockpit/buttons'));
    const iconsOf = (selector: string): Set<string> => new Set([...document.querySelectorAll<HTMLElement>(selector)].map((node) => node.dataset['icon'] ?? ''));
    const used = iconsOf('[data-icon]');
    expect(Object.keys(RETRO_ICONS).sort()).toEqual([...used].sort());
    for (const name of used) expect(vectors).toContain(`${name}.svg`);
    for (const name of iconsOf('.console-button:not([aria-disabled])')) expect(prepared).toEqual(expect.arrayContaining([`${name}.webp`, `${name}-hover.webp`]));
    for (const name of iconsOf('.console-button[aria-disabled]')) expect(prepared).toContain(`${name}-later.webp`);
    for (const name of iconsOf(WINDOW_BUTTON)) {
      expect(images).toEqual(expect.arrayContaining([`${name}.webp`, `${name}-hover.webp`]));
    }
  });

  it('keeps every Retro bitmap on its 16 by 16 grid', () => {
    for (const [name, rows] of Object.entries(RETRO_ICONS)) {
      expect(rows, name).toHaveLength(RETRO_ICON_SIZE);
      for (const row of rows) expect(row, name).toMatch(/^[.#]{16}$/u);
    }
  });

  it('paints a normal and a hover frame once per button', () => {
    const fillRect = vi.fn();
    const context = { fillRect, fillStyle: '' } as unknown as CanvasRenderingContext2D;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
    paintRetroIcons();
    const painted = fillRect.mock.calls.length;
    paintRetroIcons();
    expect(fillRect.mock.calls).toHaveLength(painted);
    const canvas = byId('pause-save', HTMLButtonElement).querySelector('canvas');
    expect([canvas?.width, canvas?.height]).toEqual([FRAME, FRAME * 2]);
    expect(canvas?.getAttribute('aria-hidden')).toBe('true');
    expect(byId('pause-save', HTMLButtonElement).querySelectorAll('canvas')).toHaveLength(1);
  });

  it('refuses an icon without a bitmap', () => {
    document.body.insertAdjacentHTML('beforeend', '<button type="button" data-icon="unknown">x</button>');
    expect(() => { paintRetroIcons(); }).toThrow('unknown');
  });
});

describe('dialog close button', () => {
  it('stands in every dialog except those that need a decision', () => {
    for (const dialog of document.querySelectorAll('dialog.modal')) {
      expect(dialog.querySelectorAll(':scope > .modal-close'), dialog.id).toHaveLength(WITHOUT_CLOSE.includes(dialog.id) ? 0 : 1);
    }
  });

  it('leaves every dialog body reachable by keyboard, because the body scrolls', () => {
    // The perk choice fills its body with buttons when it opens.
    for (const body of document.querySelectorAll('dialog.modal:not(#dlg-perk) > .modal-body')) {
      const reachable = body.matches('[tabindex="0"]') || body.querySelector('button, a[href], input, select, textarea') !== null;
      expect(reachable, body.parentElement?.id).toBe(true);
    }
  });

  it('closes its dialog like Escape, or with its own value', () => {
    wireModalClose();
    for (const [id, value] of [['dlg-pause', ''], ['dlg-import', 'no']] as const) {
      const dialog = byId(id, HTMLDialogElement);
      dialog.showModal();
      dialog.querySelector<HTMLButtonElement>('.modal-close')?.click();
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
