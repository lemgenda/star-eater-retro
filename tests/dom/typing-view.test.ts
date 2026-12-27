/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { byId } from '../../js/modules/ui/dom.ts';
import { TypingView } from '../../js/modules/ui/holo/typing-view.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';

const view = Object.assign(new EventTarget(), { height: 390 });

/** The keyboard of a sideways phone of 844 x 390 leaves 140 pixels. */
function keyboard(up: boolean): void {
  view.height = up ? 140 : 390;
  view.dispatchEvent(new Event('resize'));
}

describe('typing on a sideways phone', () => {
  const place = vi.fn();
  const account = (): HTMLDialogElement => byId('dlg-account', HTMLDialogElement);
  const typing = (): string[] => [...document.querySelectorAll('.is-typing input')].map((input) => input.id);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('visualViewport', view);
    vi.stubGlobal('screen', { width: 844, height: 390 });
    view.height = 390;
    installDialogs();
    loadIndexHtml();
    place.mockClear();
    new TypingView(place);
    account().showModal();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('does not ask for the room, which costs a layout, while nobody types', () => {
    const height = vi.fn(() => 390);
    vi.stubGlobal('visualViewport', { get height() { return height(); } });
    byId('login-forgot', HTMLElement).focus();
    vi.runAllTimers();
    expect(height).not.toHaveBeenCalled();
  });

  it('shows only the field once the keyboard is up, and follows to the next one', () => {
    byId('login-email', HTMLInputElement).focus();
    expect(typing()).toEqual([]);
    keyboard(true);
    expect(typing()).toEqual(['login-email']);
    expect(account().hasAttribute('data-typing')).toBe(true);
    expect(place).toHaveBeenCalled();
    byId('login-password', HTMLInputElement).focus();
    expect(typing()).toEqual(['login-password']);
  });

  it('shows the whole window again when the keyboard goes', () => {
    byId('login-email', HTMLInputElement).focus();
    keyboard(true);
    keyboard(false);
    expect(typing()).toEqual([]);
    expect(account().hasAttribute('data-typing')).toBe(false);
  });

  it('does not move the button of the form away under the finger', () => {
    byId('login-password', HTMLInputElement).focus();
    keyboard(true);
    const button = document.querySelector<HTMLButtonElement>('#login-form [type="submit"]');
    button?.focus();
    expect(typing()).toEqual(['login-password']);
    vi.advanceTimersByTime(150);
    expect(typing()).toEqual([]);
  });

  it('leaves tick boxes and fields outside a form alone', () => {
    keyboard(true);
    byId('signup-page', HTMLElement).hidden = false;
    byId('signup-age', HTMLInputElement).focus();
    vi.advanceTimersByTime(150);
    byId('intro-name', HTMLInputElement).focus();
    vi.advanceTimersByTime(150);
    expect(typing()).toEqual([]);
  });
});
