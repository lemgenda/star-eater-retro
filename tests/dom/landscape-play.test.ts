/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { browserScreen, LandscapePlay, onChosenRun, type QueryWatch, type ScreenPort } from '../../js/modules/app/landscape-play.ts';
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
    const refusing = fakeScreen({ lockLandscape: () => Promise.reject(new DOMException('no', 'NotSupportedError')) });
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
    const refusing = fakeScreen({ lockLandscape: () => Promise.reject(new DOMException('no', 'NotSupportedError')) });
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
    const screen = fakeScreen({ lockLandscape: () => { turning.matches = false; return Promise.resolve(); } });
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

  it('holds the screen from the first tap on the start screen, and asks once', async () => {
    const { root, screen, play } = setup();
    await Promise.all([play.hold(), play.hold()]);
    await play.hold();
    expect(root.dataset['play']).toBeUndefined();
    expect((screen as ReturnType<typeof fakeScreen>).calls).toEqual(['fullscreen', 'landscape']);
  });

  it('takes the screen again with the next tap after the player left fullscreen', async () => {
    const { screen, play } = setup();
    await play.hold();
    await screen.exitFullscreen();
    await play.hold();
    expect((screen as ReturnType<typeof fakeScreen>).calls).toEqual(['fullscreen', 'landscape', 'exit', 'fullscreen', 'landscape']);
  });

  it('asks nothing of a browser without a full screen, as Safari on iPhone', async () => {
    const screen = fakeScreen({ canFill: () => false });
    await setup({ screen }).play.hold();
    expect(screen.calls).toEqual([]);
  });

  it('stays sideways at the title: only the page is whole again', async () => {
    const { root, screen, play } = setup();
    await play.enter();
    await play.play();
    play.leave();
    expect(root.dataset['play']).toBeUndefined();
    expect((screen as ReturnType<typeof fakeScreen>).calls).toEqual(['fullscreen', 'landscape']);
  });

  it('gives the screen back to a player who wants to stay upright, even while it is changing', async () => {
    const { screen, play } = setup();
    await play.hold();
    await play.release();
    await play.release();
    expect((screen as ReturnType<typeof fakeScreen>).calls).toEqual(['fullscreen', 'landscape', 'unlock', 'exit']);
    const late = fakeScreen();
    let wanted = true;
    const changing = new LandscapePlay({ root: document.createElement('html'), screen: late, touch: new Query(true), portrait: new Query(false), lockEnabled: () => wanted, pause: vi.fn() });
    const held = changing.hold();
    wanted = false;
    await held;
    expect(late.calls).toEqual(['fullscreen', 'unlock', 'exit']);
  });

  it('lets a game on the home screen turn freely again, against its manifest', async () => {
    const { screen, play } = setup({ lock: false, screen: fakeScreen({ isInstalled: () => true }) });
    await play.release();
    expect((screen as ReturnType<typeof fakeScreen>).calls).toEqual(['any']);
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
    const lockLandscape = vi.fn(() => Promise.resolve());
    const { play } = setup({ screen: { ...fakeScreen(), isFullscreen: () => full, enterFullscreen, lockLandscape } });
    const entered = play.enter();
    const played = play.play();
    done();
    await Promise.all([entered, played]);
    expect(enterFullscreen).toHaveBeenCalledOnce();
    expect(lockLandscape).toHaveBeenCalledOnce();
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

describe('the full screen of the browser', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(document, 'fullscreenEnabled');
  });

  it.each([['Google Inc.', true], ['', true], ['Apple Computer, Inc.', false]])('for the vendor "%s": %s, since Safari lays the page over open windows', (vendor, fills) => {
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true });
    vi.spyOn(navigator, 'vendor', 'get').mockReturnValue(vendor);
    expect(browserScreen.canFill()).toBe(fills);
    if (!fills) expect(browserScreen.canLock()).toBe(false);
  });
});
