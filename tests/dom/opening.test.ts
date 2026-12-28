/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Opening } from '../../js/modules/scenes/opening.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { logRecords } from '../setup.ts';

const dialog = (): HTMLDialogElement | null => document.querySelector('#dlg-opening');
const film = (): HTMLVideoElement => {
  const video = document.querySelector<HTMLVideoElement>('#dlg-opening video');
  if (video === null) throw new Error('no film');
  return video;
};
const press = (key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  document.body.dispatchEvent(event);
  return event;
};

beforeEach(() => {
  vi.useFakeTimers();
  loadIndexHtml();
  installDialogs();
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the film before the start screen', () => {
  it('shows nothing and frees the start screen at once when no film is wanted', async () => {
    const opening = new Opening(false);
    await opening.over;
    expect(opening.playing).toBe(false);
    expect(document.querySelector('#dlg-opening video')).toBeNull();
  });

  it('plays without sound and ends with the film', async () => {
    const opening = new Opening(true);
    expect(opening.playing).toBe(true);
    expect(film().muted).toBe(true);
    expect(film().src).toContain('opening.mp4');
    film().dispatchEvent(new Event('ended'));
    await opening.over;
    expect(opening.playing).toBe(false);
    expect(document.querySelector('#dlg-opening video')).toBeNull();
  });

  it('ends with a click and with any key, which does nothing else', async () => {
    const clicked = new Opening(true);
    dialog()?.click();
    await clicked.over;

    const behind = vi.fn();
    document.body.addEventListener('keydown', behind);
    const pressed = new Opening(true);
    expect(press('a').defaultPrevented).toBe(true);
    await pressed.over;
    expect(behind).not.toHaveBeenCalled();
    press('a');
    expect(behind).toHaveBeenCalledOnce();
  });

  it('stays for a modifier and a shortcut of the browser', () => {
    const opening = new Opening(true);
    expect(press('Shift').defaultPrevented).toBe(false);
    expect(press('r', { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(opening.playing).toBe(true);
    opening.skip();
  });

  it('waits, unseen, until it may begin, and then starts once', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play');
    play.mockClear();
    const opening = new Opening(true, true);
    vi.advanceTimersByTime(60_000);
    expect(dialog()?.open).toBe(true);
    expect(opening.playing).toBe(false);
    expect(film().hidden).toBe(true);
    expect(press('Enter').defaultPrevented).toBe(false);
    opening.begin();
    opening.begin();
    expect(film().hidden).toBe(false);
    expect(opening.playing).toBe(true);
    expect(play).toHaveBeenCalledOnce();
    film().dispatchEvent(new Event('ended'));
    await opening.over;

    const left = new Opening(true, true);
    left.skip();
    await left.over;
    left.begin();
    expect(left.playing).toBe(false);
    expect(play).toHaveBeenCalledOnce();
  });

  it('waits for the answer to a question, which opens over it, and for the turn as well', async () => {
    let answer = (): void => undefined;
    const ask = vi.fn(() => {
      expect(dialog()?.open).toBe(true);
      return new Promise<void>((resolve) => {
        answer = resolve;
      });
    });
    const opening = new Opening(true, true, ask);
    opening.begin();
    expect(opening.playing).toBe(false);
    answer();
    await vi.waitFor(() => { expect(opening.playing).toBe(true); });
    opening.skip();
    await opening.over;

    const upright = new Opening(true, true, ask);
    answer();
    await vi.advanceTimersByTimeAsync(10);
    expect(upright.playing).toBe(false);
    upright.begin();
    expect(upright.playing).toBe(true);
    upright.skip();
  });

  it('keeps the start screen waiting for the answer when no film plays', async () => {
    let answer = (): void => undefined;
    const over = vi.fn();
    const opening = new Opening(false, false, () => new Promise<void>((resolve) => {
      answer = resolve;
    }));
    const waited = opening.over.then(over);
    await vi.advanceTimersByTimeAsync(10);
    expect(over).not.toHaveBeenCalled();
    answer();
    await waited;
    expect(over).toHaveBeenCalledOnce();
  });

  it('offers sound with a press that does not end the film, by mouse and by keyboard', async () => {
    const button = (): HTMLButtonElement => byId('opening-sound', HTMLButtonElement);
    const opening = new Opening(true);
    expect(button().hidden).toBe(true);
    opening.offerSound();
    expect(button().hidden).toBe(false);
    expect(press('Tab').defaultPrevented).toBe(false);
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    button().dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(false);
    button().click();
    expect(button().hidden).toBe(true);
    expect(opening.playing).toBe(true);
    dialog()?.click();
    await opening.over;
    opening.offerSound();
    expect(button().hidden).toBe(true);
  });

  it('gives up a film that does not start in time, and one that stalls', async () => {
    const late = new Opening(true);
    vi.advanceTimersByTime(2500);
    await late.over;

    const stalled = new Opening(true);
    film().dispatchEvent(new Event('playing'));
    vi.advanceTimersByTime(9000);
    expect(stalled.playing).toBe(true);
    vi.advanceTimersByTime(1000);
    await stalled.over;
  });

  it('logs a film that cannot be read or is refused, and goes on', async () => {
    const broken = new Opening(true);
    film().dispatchEvent(new Event('error'));
    await broken.over;
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(new DOMException('no', 'NotAllowedError'));
    await new Opening(true).over;
    expect(logRecords.map((record) => record.event)).toEqual(['opening.filmFailed', 'opening.refused']);
  });
});
