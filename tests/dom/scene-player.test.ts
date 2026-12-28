/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DRAWN_SCENES } from '../../js/modules/scenes/drawn/drawn-scenes.ts';
import { toRetroColours } from '../../js/modules/scenes/drawn/drawn-screen.ts';
import { Kit } from '../../js/modules/scenes/drawn/kit.ts';
import { FilmShelf } from '../../js/modules/scenes/film-shelf.ts';
import { SCENE_IDS, SCENE_SECONDS } from '../../js/modules/scenes/scene-ids.ts';
import { ScenePlayer } from '../../js/modules/scenes/scene-player.ts';
import type { VisualStyleId } from '../../shared/visual-styles.ts';

/** A 2D context that takes every call and rejects numbers a browser would reject. */
function strictContext(): { ctx: CanvasRenderingContext2D; calls: () => number } {
  let calls = 0;
  const radii: Readonly<Record<string, readonly number[]>> = { arc: [2], ellipse: [2, 3], createRadialGradient: [2, 5] };
  const store: Record<string | symbol, unknown> = {};
  const ctx = new Proxy(store, {
    get(target, key) {
      if (key in target) return target[key];
      return (...args: unknown[]) => {
        calls += 1;
        for (const arg of args) if (typeof arg === 'number' && !Number.isFinite(arg)) throw new TypeError(`${String(key)}: ${String(arg)}`);
        for (const i of radii[String(key)] ?? []) if (Number(args[i]) < 0) throw new RangeError(`${String(key)}: negative radius`);
        if (key === 'getImageData') return { data: new Uint8ClampedArray(16), width: 2, height: 2 };
        return { addColorStop: () => undefined };
      };
    },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls: () => calls };
}

let clock = 0;
let frames: FrameRequestCallback[] = [];
const tick = (ms: number): void => {
  clock += ms;
  const due = frames;
  frames = [];
  for (const frame of due) frame(clock);
};
const settled = async (): Promise<void> => {
  await vi.dynamicImportSettled();
  await Promise.resolve();
};

function player(style: VisualStyleId) {
  document.body.innerHTML = '<button id="before"></button><div id="root" hidden><div id="screen"></div><p id="k"></p><p id="t"></p><p id="s"></p><button id="skip"></button></div>';
  const node = (id: string): HTMLElement => document.querySelector<HTMLElement>(`#${id}`) ?? document.body;
  const skip = document.querySelector<HTMLButtonElement>('#skip');
  if (skip === null) throw new Error('no button');
  const films = new FilmShelf();
  return { root: node('root'), screen: node('screen'), title: node('t'), skip, films, scenes: new ScenePlayer({ root: node('root'), screen: node('screen'), kicker: node('k'), title: node('t'), sub: node('s'), skip, films, style: () => style }) };
}

beforeEach(() => {
  clock = 1000;
  frames = [];
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => strictContext().ctx);
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('drawn scenes', () => {
  it.each(SCENE_IDS)('%s draws from its first to its last moment', (id) => {
    const { ctx, calls } = strictContext();
    const kit = new Kit(ctx);
    for (let seconds = 0; seconds <= SCENE_SECONDS; seconds += 0.17) {
      const before = calls();
      DRAWN_SCENES[id](kit, seconds);
      expect(calls() - before, `${id} at ${String(seconds)} s`).toBeGreaterThan(100);
    }
  });

  it('gives Retro ten levels of each colour and a true black', () => {
    const data = new Uint8ClampedArray([5, 12, 20, 255, 90, 140, 201, 255]);
    toRetroColours({ data, width: 2 });
    expect([...data.slice(0, 4)]).toEqual([0, 0, 0, 255]);
    for (const value of [...data.slice(4, 7)]) expect(Math.abs(value / 25.5 - Math.round(value / 25.5))).toBeLessThan(0.03);
  });
});

describe('scene player', () => {
  it('draws the scene in Modern, says whose it is, and ends by itself', async () => {
    const { scenes, root, screen, title } = player('modern');
    document.querySelector<HTMLElement>('#before')?.focus();
    const shown = scenes.play('skullReaper-intro', { kicker: 'Warning', title: 'Skull Reaper', sub: '' });
    // Nothing covers the page before the picture is there.
    expect(root.hidden).toBe(true);
    await settled();
    expect(root.hidden).toBe(false);
    expect(title.textContent).toBe('Skull Reaper');
    expect(screen.querySelector('canvas')?.width).toBe(1280);
    tick(2000);
    tick(SCENE_SECONDS * 1000);
    expect(await shown).toBe(true);
    expect(root.hidden).toBe(true);
    expect(screen.children).toHaveLength(0);
    expect(document.activeElement?.id).toBe('before');
  });

  it('skips on a key or a click, but not on the keys of the fight just before', async () => {
    const { scenes, screen, skip } = player('retro');
    const game = vi.fn();
    window.addEventListener('keydown', game);
    const shown = scenes.play('victory', null);
    await settled();
    expect(screen.querySelector('canvas')?.width).toBe(256);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', cancelable: true }));
    tick(800);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', repeat: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }));
    expect(screen.children).toHaveLength(1);
    // Only the modifier reached the game.
    expect(game).toHaveBeenCalledTimes(1);
    skip.click();
    expect(await shown).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    expect(game).toHaveBeenCalledTimes(2);
    window.removeEventListener('keydown', game);
  });

  it('plays the film without sound in Futuristic', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    const { scenes, root, screen, films } = player('futuristic');
    films.prepare(['theMachine-defeat', 'game-over']);
    const shown = scenes.play('theMachine-defeat', null);
    const video = screen.querySelector('video');
    expect(video?.src).toContain('machine-defeat.mp4');
    expect(video?.muted).toBe(true);
    expect(play).toHaveBeenCalledTimes(1);
    expect(root.hidden).toBe(true);
    video?.dispatchEvent(new Event('playing'));
    expect(root.hidden).toBe(false);
    video?.dispatchEvent(new Event('ended'));
    expect(await shown).toBe(true);
  });

  it('holds the last picture until the next film runs, so the game never shows between them', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    const { scenes, root, screen } = player('futuristic');
    document.querySelector<HTMLElement>('#before')?.focus();
    const first = scenes.play('theMachine-intro', null, () => true);
    const one = screen.querySelector('video');
    one?.dispatchEvent(new Event('playing'));
    one?.dispatchEvent(new Event('ended'));
    expect(await first).toBe(true);
    expect([root.hidden, [...screen.children]]).toEqual([false, [one]]);

    const second = scenes.play('skullReaper-intro', null);
    const two = screen.lastElementChild;
    expect([root.hidden, [...screen.children]]).toEqual([false, [one, two]]);
    two?.dispatchEvent(new Event('playing'));
    expect([...screen.children]).toEqual([two]);
    two?.dispatchEvent(new Event('ended'));
    expect(await second).toBe(true);
    expect([root.hidden, screen.children.length, document.activeElement?.id]).toEqual([true, 0, 'before']);
  });

  it('gives up a film that does not start, fails or is refused, so the game goes on', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
      const { scenes, screen, root } = player('futuristic');
      const late = scenes.play('main-intro', null);
      vi.advanceTimersByTime(2500);
      expect(await late).toBe(false);
      const broken = scenes.play('main-intro', null);
      screen.querySelector('video')?.dispatchEvent(new Event('error'));
      expect(await broken).toBe(false);
      play.mockRejectedValue(new DOMException('no', 'NotAllowedError'));
      expect(await scenes.play('main-intro', null)).toBe(false);
      expect(root.hidden).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('gives up a drawing the browser cannot paint', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(await player('modern').scenes.play('game-over', null)).toBe(false);
  });
});
