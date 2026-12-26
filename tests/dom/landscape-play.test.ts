/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi } from 'vitest';
import { LandscapePlay, onChosenRun, type QueryWatch, type ScreenPort } from '../../js/modules/app/landscape-play.ts';
import { fakeScreen } from '../helpers/fake-screen.ts';

class Query implements QueryWatch {
  matches: boolean;
  readonly #listeners: (() => void)[] = [];

  constructor(matches: boolean) {
    this.matches = matches;
  }

  addEventListener(_type: 'change', listener: () => void): void {
    this.#listeners.push(listener);
  }

  set(matches: boolean): void {
    this.matches = matches;
    for (const listener of this.#listeners) listener();
  }
}

function setup(o: { touch?: boolean; lock?: boolean; screen?: ScreenPort } = {}) {
  const root = document.createElement('html');
  const screen = o.screen ?? fakeScreen();
  const portrait = new Query(false);
  const pause = vi.fn();
  const play = new LandscapePlay({
    root,
    screen,
    touch: new Query(o.touch ?? true),
    portrait,
    lockEnabled: () => o.lock ?? true,
    pause,
  });
  return { root, screen, portrait, pause, play };
}

describe('LandscapePlay', () => {
  it('on a touch screen goes fullscreen, locks landscape and marks the page', async () => {
    const { root, screen, play } = setup();
    await play.enter();
    expect(root.dataset['play']).toBe('touch');
    await play.play();
    expect((screen as ReturnType<typeof fakeScreen>).calls).toEqual(['fullscreen', 'landscape']);
  });

  it('leaves the page alone on a mouse and keyboard screen', async () => {
    const { root, screen, play } = setup({ touch: false });
    await play.enter();
    expect(root.dataset['play']).toBeUndefined();
    expect((screen as ReturnType<typeof fakeScreen>).calls).toEqual([]);
  });

  it('keeps the touch layout but never locks when the setting is off (WCAG 1.3.4)', async () => {
    const { root, screen, play } = setup({ lock: false });
    await play.enter();
    expect(root.dataset['play']).toBe('touch');
    expect((screen as ReturnType<typeof fakeScreen>).calls).toEqual([]);
  });

  it('plays on when the browser refuses the lock, as iOS Safari does', async () => {
    const refusing = fakeScreen({ lock: () => Promise.reject(new DOMException('no', 'NotSupportedError')) });
    const { root, play } = setup({ screen: refusing });
    await expect(play.enter()).resolves.toBeUndefined();
    expect(root.dataset['play']).toBe('touch');
  });

  it('rethrows errors that are not a browser refusal', async () => {
    const broken = fakeScreen({ enterFullscreen: () => Promise.reject(new RangeError('bug')) });
    await expect(setup({ screen: broken }).play.enter()).rejects.toThrow(RangeError);
  });

  it('pauses when the device turns upright mid-run, and only then', async () => {
    const { portrait, pause, play } = setup();
    portrait.set(true);
    expect(pause).not.toHaveBeenCalled();
    portrait.set(false);
    await play.enter();
    portrait.set(true);
    expect(pause).toHaveBeenCalledOnce();
  });

  it('does not let a run play upright where the browser refuses the lock', async () => {
    const refusing = fakeScreen({ lock: () => Promise.reject(new DOMException('no', 'NotSupportedError')) });
    const { portrait, pause, play } = setup({ screen: refusing });
    portrait.matches = true;
    await play.play();
    expect(pause).not.toHaveBeenCalled();
    const entering = play.enter();
    await play.play();
    await entering;
    expect(pause).toHaveBeenCalledOnce();
    portrait.matches = false;
    await play.play();
    expect(pause).toHaveBeenCalledOnce();
  });

  it('waits for the lock to turn the screen before it judges', async () => {
    const turning = new Query(true);
    const pause = vi.fn();
    const screen = fakeScreen({ lock: () => { turning.matches = false; return Promise.resolve(); } });
    const play = new LandscapePlay({ root: document.createElement('html'), screen, touch: new Query(true), portrait: turning, lockEnabled: () => true, pause });
    const entering = play.enter();
    await play.play();
    await entering;
    expect(pause).not.toHaveBeenCalled();
  });

  it('lets a run play upright when the player turned the lock off (WCAG 1.3.4)', async () => {
    const { portrait, pause, play } = setup({ lock: false });
    portrait.matches = true;
    await play.enter();
    await play.play();
    expect(pause).not.toHaveBeenCalled();
  });

  it('turns upright for a dialog that interrupts the run, and back when play goes on', async () => {
    const { screen, play } = setup();
    await play.rest();
    await play.enter();
    await play.play();
    await play.rest();
    await play.play();
    expect((screen as ReturnType<typeof fakeScreen>).calls).toEqual(['fullscreen', 'landscape', 'portrait', 'landscape']);
  });

  it('does not turn sideways first when a run opens with a perk offer', async () => {
    const { screen, pause, play } = setup();
    const entering = play.enter();
    await Promise.all([entering, play.play(), play.rest()]);
    expect((screen as ReturnType<typeof fakeScreen>).calls).toEqual(['fullscreen', 'portrait']);
    expect(pause).not.toHaveBeenCalled();
  });

  it('never turns the screen for a dialog when the setting is off or fullscreen was left', async () => {
    const off = setup({ lock: false });
    await off.play.enter();
    await off.play.rest();
    expect((off.screen as ReturnType<typeof fakeScreen>).calls).toEqual([]);
    const { screen, play } = setup();
    await play.enter();
    await screen.exitFullscreen();
    await play.rest();
    expect((screen as ReturnType<typeof fakeScreen>).calls).not.toContain('portrait');
  });

  it('gives the page and the screen back at the title', async () => {
    const { root, screen, play } = setup();
    await play.enter();
    await play.play();
    await play.leave();
    expect(root.dataset['play']).toBeUndefined();
    expect((screen as ReturnType<typeof fakeScreen>).calls).toEqual(['fullscreen', 'landscape', 'unlock', 'exit']);
    await play.leave();
    expect((screen as ReturnType<typeof fakeScreen>).calls).toHaveLength(4);
  });
});

describe('a run that starts while the screen is still changing', () => {
  it('asks for fullscreen once, waits for it and then turns the screen', async () => {
    let full = false;
    let done = (): void => undefined;
    // A second request would be refused: the first one used up the tap.
    const enterFullscreen = vi.fn(() => enterFullscreen.mock.calls.length > 1
      ? Promise.reject(new TypeError('API can only be initiated by a user gesture.'))
      : new Promise<void>((resolve) => {
        done = () => {
          full = true;
          resolve();
        };
      }));
    const lock = vi.fn(() => Promise.resolve());
    const { play } = setup({ screen: { ...fakeScreen(), isFullscreen: () => full, enterFullscreen, lock } });
    const entered = play.enter();
    const played = play.play();
    done();
    await Promise.all([entered, played]);
    expect(enterFullscreen).toHaveBeenCalledOnce();
    expect(lock).toHaveBeenCalledWith('landscape');
  });
});

describe('onChosenRun', () => {
  it('begins play when a run is chosen over the start screen, once, and not when it is only closed', () => {
    const intro = document.createElement('dialog');
    const play = { active: false };
    const begin = vi.fn();
    // As a real dialog starts; jsdom leaves it undefined.
    intro.returnValue = '';
    onChosenRun(intro, play, begin);
    intro.dispatchEvent(new Event('close'));
    expect(begin).not.toHaveBeenCalled();
    intro.returnValue = 'santa';
    intro.dispatchEvent(new Event('close'));
    expect(begin).toHaveBeenCalledOnce();
    play.active = true;
    intro.dispatchEvent(new Event('close'));
    expect(begin).toHaveBeenCalledOnce();
  });
});
