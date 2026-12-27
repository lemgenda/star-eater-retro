import { describe, expect, it, vi } from 'vitest';
import type { NoteSink } from '../../js/modules/audio/music/chip-voices.ts';
import { RecordedVoices, type Note } from '../../js/modules/audio/music/recorded-voices.ts';
import type { InstrumentDef } from '../../js/modules/config/schemas.ts';
import { logRecords } from '../setup.ts';

const BASS: InstrumentDef = { wave: 'sawtooth', gain: 0.3, attack: 0.01, decay: 0.1, sustain: 0.3, release: 0.04 };

function setup(record: (note: Note) => Promise<AudioBuffer> = (note) => Promise.resolve({ duration: note.seconds } as AudioBuffer)) {
  const replayed: { at: number; stop: number | null; level: number }[] = [];
  const ctx = {
    sampleRate: 48000,
    createGain: () => ({ gain: { setTargetAtTime: (level: number) => { const last = replayed.at(-1); if (last !== undefined) last.level = level; } }, connect: vi.fn(), disconnect: vi.fn() }),
    createBufferSource: () => {
      const entry = { at: Number.NaN, stop: null as number | null, level: 1 };
      return {
        connect: vi.fn(),
        addEventListener: vi.fn(),
        start: (at: number) => { entry.at = at; replayed.push(entry); },
        stop: (at: number) => { entry.stop = at; },
      };
    },
  };
  const live = vi.fn<NoteSink['play']>(() => ({ cut: () => undefined }));
  const recorded = vi.fn(record);
  const voices = new RecordedVoices(ctx as unknown as BaseAudioContext, () => ({}) as AudioNode, { play: live }, recorded);
  return { voices, live, recorded, replayed };
}

describe('recorded notes of the music', () => {
  it('builds a note once and replays it from then on', async () => {
    const { voices, live, recorded, replayed } = setup();
    voices.play(BASS, 110, 1, 0.2, 1);
    await Promise.resolve();
    await Promise.resolve();
    for (let at = 2; at < 12; at++) voices.play(BASS, 110, at, 0.2, 1);
    expect(live).toHaveBeenCalledTimes(1);
    expect(recorded).toHaveBeenCalledTimes(1);
    expect(replayed.map(({ at }) => at)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it('keeps notes apart that differ in pitch, length, loudness or instrument', async () => {
    const { voices, live } = setup();
    const notes: Parameters<NoteSink['play']>[] = [[BASS, 110, 1, 0.2, 1], [BASS, 220, 1, 0.2, 1], [BASS, 110, 1, 0.4, 1], [BASS, 110, 1, 0.2, 0.7], [{ ...BASS, wave: 'sine' }, 110, 1, 0.2, 1]];
    for (const note of notes) {
      voices.play(...note);
      await Promise.resolve();
      await Promise.resolve();
    }
    expect(live).toHaveBeenCalledTimes(notes.length);
  });

  it('records one note at a time and leaves very long ones live', () => {
    const { voices, recorded } = setup();
    voices.play(BASS, 55, 1, 10, 1);
    expect(recorded).not.toHaveBeenCalled();
    voices.play(BASS, 110, 1, 0.2, 1);
    voices.play(BASS, 220, 1, 0.2, 1);
    expect(recorded).toHaveBeenCalledTimes(1);
  });

  it('forgets the oldest recordings when they add up to more than it keeps', async () => {
    const { voices, live } = setup(() => Promise.resolve({ duration: 100 } as AudioBuffer));
    for (const hz of [110, 220, 110]) {
      voices.play(BASS, hz, 1, 0.2, 1);
      await Promise.resolve();
      await Promise.resolve();
    }
    expect(live).toHaveBeenCalledTimes(3);
  });

  it('fades a sounding note out and drops one that has not started', async () => {
    const { voices, replayed } = setup();
    voices.play(BASS, 110, 1, 0.2, 1);
    await Promise.resolve();
    await Promise.resolve();
    voices.play(BASS, 110, 5, 0.2, 1).cut(5.1);
    voices.play(BASS, 110, 6, 0.2, 1).cut(5.1);
    expect(replayed[0]).toMatchObject({ level: 0 });
    expect(replayed[0]?.stop).toBeCloseTo(5.28, 5);
    expect(replayed[1]?.stop).toBe(6);
  });

  it('goes on live and says so when recording fails', async () => {
    const { voices, live, recorded } = setup(() => Promise.reject(new DOMException('no memory', 'NotSupportedError')));
    voices.play(BASS, 110, 1, 0.2, 1);
    await vi.waitFor(() => { expect(logRecords.some((r) => r.event === 'audio.noteRecordingRejected')).toBe(true); });
    voices.play(BASS, 110, 2, 0.2, 1);
    expect(live).toHaveBeenCalledTimes(2);
    expect(recorded).toHaveBeenCalledTimes(1);
  });
});
