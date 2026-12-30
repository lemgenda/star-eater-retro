// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MusicStatus } from '../../js/modules/audio/audio-port.ts';
import { connectMusicDisplays } from '../../js/modules/ui/music-display/music-display.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { VISUAL_STYLE_IDS, type VisualStyleId } from '../../shared/visual-styles.ts';
import { recordingContext, type RecordingContext } from '../helpers/dom-doubles.ts';

type Notice = (entries: { contentRect: { width: number; height: number } }[]) => void;

let notices: Notice[] = [];
let rec: RecordingContext;
let status: MusicStatus;
let style: VisualStyleId;
let still: boolean;
let lemnet: boolean;
let running: boolean;
let reads: number;

const markup = (size: string): string =>
  `<div class="music-display" data-size="${size}"><p class="music-label"><span class="music-name"></span><span class="music-tempo"></span></p><canvas class="music-bars"></canvas></div>`;

/** The displays named, each given a size as a browser would. */
function show(sizes: readonly string[], seen = true): (now: number) => void {
  document.body.innerHTML = sizes.map(markup).join('');
  const update = connectMusicDisplays({
    music: {
      get status() {
        return status;
      },
      readBands: (bands) => {
        reads += 1;
        bands.splice(0, bands.length, ...Array.from({ length: 20 }, (_, i) => 1 - i / 20));
      },
    },
    bpm: () => 150,
    style: () => style,
    lemnet: () => lemnet,
    still: () => still,
    running: () => running,
  });
  if (seen) for (const notice of notices) notice([{ contentRect: { width: 400, height: 60 } }]);
  return update;
}

const painted = (): number => rec.calls.filter((call) => call.startsWith('clearRect')).length;
const text = (): string => document.querySelector('.music-label')?.textContent ?? '';

beforeEach(() => {
  notices = [];
  rec = recordingContext();
  status = { piece: 'main', paused: false, silent: false };
  style = 'retro';
  still = false;
  lemnet = false;
  running = true;
  reads = 0;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => rec.context);
  vi.stubGlobal('ResizeObserver', class {
    constructor(notice: Notice) {
      notices.push(notice);
    }
    observe(): void {
      rec.calls.push('observe');
    }
  });
});

afterEach(() => {
  setLocale('en');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('music display', () => {
  it.each(VISUAL_STYLE_IDS)('draws its bars anew each frame in %s', (id) => {
    style = id;
    const update = show(['wide']);
    update(0);
    update(16);
    expect(painted()).toBe(2);
    expect(rec.calls.some((call) => call.startsWith('fillRect'))).toBe(true);
  });

  it('writes the piece and its tempo, in both languages, and turns red for a boss', () => {
    const update = show(['wide']);
    update(0);
    expect(text()).toBe('Main theme// 150 BPM');
    setLocale('hr');
    status = { ...status, piece: 'boss.theMachine' };
    update(16);
    expect(text()).toBe('Uzbuna: boss// 150 BPM');
    expect(document.querySelector<HTMLElement>('.music-display')?.dataset['tone']).toBe('alarm');
  });

  it('names LemNet, which plays the music of Survival', () => {
    status = { ...status, piece: 'endless' };
    const update = show(['wide']);
    update(0);
    expect(text()).toContain('Survival');
    lemnet = true;
    update(16);
    expect(text()).toContain('LemNet');
  });

  it('draws nothing out of sight', () => {
    const update = show(['wide'], false);
    update(0);
    expect(painted()).toBe(0);
    expect(reads).toBe(0);
  });

  it('draws one picture while muted and starts again with the music', () => {
    status = { ...status, silent: true };
    const update = show(['wide']);
    for (let now = 0; now < 160; now += 16) update(now);
    expect(painted()).toBe(1);
    expect(reads).toBe(0);
    status = { ...status, silent: false };
    update(200);
    update(216);
    expect(painted()).toBe(3);
  });

  it('stands still while motion is reduced, but follows a change of piece', () => {
    still = true;
    const update = show(['wide']);
    for (let now = 0; now < 160; now += 16) update(now);
    expect(painted()).toBe(1);
    status = { ...status, piece: 'boss.theMachine' };
    update(200);
    expect(painted()).toBe(2);
    expect(reads).toBe(0);
  });

  it('shows the small one during a run only, at half the frames', () => {
    running = false;
    const update = show(['strip']);
    update(0);
    expect(painted()).toBe(0);
    running = true;
    for (let i = 0; i < 60; i += 1) update(i * 16);
    expect(painted()).toBe(30);
  });
});
