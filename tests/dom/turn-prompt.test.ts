/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { QueryWatch } from '../../js/modules/app/landscape-play.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { TurnPrompt } from '../../js/modules/ui/turn-prompt.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';

function setup(o: { touch?: boolean; upright?: boolean; wanted?: boolean; canTurn?: boolean } = {}) {
  let changed = (): void => undefined;
  const portrait = { matches: o.upright ?? true, addEventListener: (_type: 'change', listener: () => void) => { changed = listener; } } satisfies QueryWatch;
  let wanted = o.wanted ?? true;
  const turn = vi.fn();
  const stay = vi.fn(() => { wanted = false; });
  const settled = vi.fn();
  new TurnPrompt({ settled, touch: { matches: o.touch ?? true }, portrait, wanted: () => wanted, canTurn: o.canTurn ?? true, turn, stay });
  const hold = (upright: boolean): void => {
    portrait.matches = upright;
    changed();
  };
  return { dialog: byId('dlg-turn', HTMLDialogElement), turn, stay, settled, hold };
}

describe('the request to turn the device', () => {
  beforeEach(() => {
    installDialogs();
    loadIndexHtml();
  });

  it('shows on an upright phone and goes away once it is sideways', () => {
    const { dialog, hold } = setup();
    expect(dialog.open).toBe(true);
    hold(false);
    expect(dialog.open).toBe(false);
    hold(true);
    expect(dialog.open).toBe(true);
  });

  it('takes over the question that the boot script has shown, and closes it when nobody asks any more', () => {
    const early = byId('dlg-turn', HTMLDialogElement);
    const stay = byId('turn-stay', HTMLButtonElement);
    early.showModal();
    expect(stay.disabled).toBe(true);
    const { settled } = setup();
    expect(early.open).toBe(true);
    expect(stay.disabled).toBe(false);
    expect(settled).not.toHaveBeenCalled();
    loadIndexHtml();
    byId('dlg-turn', HTMLDialogElement).showModal();
    const turned = setup({ upright: false });
    expect(turned.dialog.open).toBe(false);
    expect(turned.settled).toHaveBeenCalled();
  });

  it('lets what waited go on once the device is sideways, or the player stays upright', () => {
    const { settled, hold } = setup();
    expect(settled).not.toHaveBeenCalled();
    hold(false);
    expect(settled).toHaveBeenCalledOnce();
    loadIndexHtml();
    const upright = setup();
    byId('turn-stay', HTMLButtonElement).click();
    expect(upright.settled).toHaveBeenCalled();
    loadIndexHtml();
    expect(setup({ upright: false }).settled).toHaveBeenCalled();
  });

  it.each([{ touch: false }, { upright: false }, { wanted: false }])('stays away for %o', (o) => {
    expect(setup(o).dialog.open).toBe(false);
  });

  it('turns the screen where the browser can, and offers no such button where it cannot (Safari)', () => {
    const { turn } = setup();
    byId('turn-play', HTMLButtonElement).click();
    expect(turn).toHaveBeenCalledOnce();
    loadIndexHtml();
    setup({ canTurn: false });
    expect(byId('turn-play', HTMLButtonElement).hidden).toBe(true);
  });

  it('lets the player stay upright with a warning (WCAG 1.3.4)', () => {
    const { dialog, stay, hold } = setup();
    const button = byId('turn-stay', HTMLButtonElement);
    expect(byId(button.getAttribute('aria-describedby') ?? '', HTMLElement).textContent).toContain('not pleasant');
    button.click();
    expect(stay).toHaveBeenCalledOnce();
    expect(dialog.open).toBe(false);
    hold(true);
    expect(dialog.open).toBe(false);
  });

  it('comes back over a window that opens later, and Escape does not close it', async () => {
    const { dialog } = setup();
    const shown = vi.spyOn(dialog, 'showModal');
    byId('dlg-settings', HTMLDialogElement).showModal();
    await vi.waitFor(() => { expect(shown).toHaveBeenCalledOnce(); });
    expect(dialog.open).toBe(true);
    const cancel = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
  });
});
