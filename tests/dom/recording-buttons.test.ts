/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayRecording } from '../../js/modules/recording/play-recording.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { RecordingButtons } from '../../js/modules/ui/recording-buttons.ts';
import { loadIndexHtml } from '../helpers/dom-doubles.ts';

const recording = { format: 1, moves: [[600, 0, 0, 0, null]] } as unknown as PlayRecording;
const button = (id = 'pause-recording'): HTMLButtonElement => byId(id, HTMLButtonElement);

beforeEach(loadIndexHtml);
afterEach(() => {
  vi.restoreAllMocks();
});

describe('the button that saves the recording of a run', () => {
  it('shows for testers with ten seconds of play, in the pause and at the end', () => {
    let allowed = true;
    const recorder = { recording, steps: 599 };
    const buttons = new RecordingButtons({ recorder, allowed: () => allowed, now: () => new Date(0), say: vi.fn() });
    buttons.sync();
    expect(button().hidden).toBe(true);
    recorder.steps = 600;
    buttons.sync();
    expect(button().hidden).toBe(false);
    expect(button('over-recording').hidden).toBe(false);
    allowed = false;
    buttons.sync();
    expect(button().hidden).toBe(true);
  });

  it('saves the controls as a file and says so', async () => {
    const files: Blob[] = [];
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: (file: Blob) => { files.push(file); return 'blob:play'; }, revokeObjectURL: vi.fn() }));
    let name = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(this: HTMLAnchorElement) { name = this.download; });
    const say = vi.fn();
    new RecordingButtons({ recorder: { recording, steps: 600 }, allowed: () => true, now: () => new Date('2026-12-28T20:15:30Z'), say }).sync();
    button().click();
    expect(name).toBe('star-eater-play-2026-12-28T20-15-30.json');
    expect(JSON.parse(await (files[0] ?? new Blob()).text())).toEqual(recording);
    expect(say).toHaveBeenCalledWith('Play recording saved to your downloads.');
    vi.unstubAllGlobals();
  });
});
