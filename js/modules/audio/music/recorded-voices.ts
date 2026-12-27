/**
 * Plays the notes of the music from recordings. A loop has about a thousand
 * notes but only about eighty different ones, and building the oscillators and
 * filters of a note costs the frame it falls in. So the first time a note is
 * played live and recorded beside the game; from then on it is one buffer.
 */
import type { InstrumentDef } from '../../config/schemas.ts';
import { detach } from '../../core/detach.ts';
import { ChipVoices, CUT_FADE, type NoteSink, type VoiceHandle } from './chip-voices.ts';

/** All recordings together, in seconds: two pieces of music, about 33 MB. */
const KEPT_SECONDS = 180;
/** Longer notes are rare and large, so they stay live. */
const LONGEST_SECONDS = 4;

export interface Note {
  readonly inst: InstrumentDef;
  readonly hz: number | null;
  readonly gate: number;
  readonly velocity: number;
  /** How long it sounds, in seconds. */
  readonly seconds: number;
}

type Recorder = (note: Note, sampleRate: number) => Promise<AudioBuffer>;

const recordNote: Recorder = (note, sampleRate) => {
  const studio = new OfflineAudioContext(1, Math.ceil(note.seconds * sampleRate), sampleRate);
  new ChipVoices(studio, () => studio.destination).play(note.inst, note.hz, 0, note.gate, note.velocity);
  return studio.startRendering();
};

export class RecordedVoices implements NoteSink {
  readonly #ctx: BaseAudioContext;
  readonly #out: () => AudioNode;
  readonly #live: NoteSink;
  readonly #record: Recorder;
  readonly #kept = new Map<string, AudioBuffer>();
  readonly #instruments = new Map<InstrumentDef, number>();
  #seconds = 0;
  #recording = false;

  constructor(ctx: BaseAudioContext, out: () => AudioNode, live: NoteSink, record: Recorder = recordNote) {
    this.#ctx = ctx;
    this.#out = out;
    this.#live = live;
    this.#record = record;
  }

  play(inst: InstrumentDef, hz: number | null, at: number, gate: number, velocity: number): VoiceHandle {
    const key = this.#key(inst, hz, gate, velocity);
    const buffer = this.#kept.get(key);
    if (buffer !== undefined) return this.#replay(buffer, at);
    const seconds = Math.max(gate, inst.attack + inst.decay) + inst.release;
    // One at a time: a note that finds the recorder busy gets its turn when it comes round again.
    if (!this.#recording && seconds <= LONGEST_SECONDS) {
      this.#recording = true;
      detach(this.#keep(key, { inst, hz, gate, velocity, seconds }), 'audio.noteRecordingRejected');
    }
    return this.#live.play(inst, hz, at, gate, velocity);
  }

  #key(inst: InstrumentDef, hz: number | null, gate: number, velocity: number): string {
    let id = this.#instruments.get(inst);
    if (id === undefined) {
      id = this.#instruments.size;
      this.#instruments.set(inst, id);
    }
    return [id, hz, gate, velocity].join('|');
  }

  /** A failed recording leaves the recorder busy: it would fail for every note, and the music goes on live. */
  async #keep(key: string, note: Note): Promise<void> {
    const buffer = await this.#record(note, this.#ctx.sampleRate);
    this.#kept.set(key, buffer);
    this.#seconds += buffer.duration;
    for (const [oldest, old] of this.#kept) {
      if (this.#seconds <= KEPT_SECONDS) break;
      this.#kept.delete(oldest);
      this.#seconds -= old.duration;
    }
    this.#recording = false;
  }

  #replay(buffer: AudioBuffer, at: number): VoiceHandle {
    const source = this.#ctx.createBufferSource();
    source.buffer = buffer;
    const amp = this.#ctx.createGain();
    source.connect(amp);
    amp.connect(this.#out());
    source.start(at);
    source.addEventListener('ended', () => {
      amp.disconnect();
    });
    return {
      cut: (when: number) => {
        amp.gain.setTargetAtTime(0, when, CUT_FADE);
        // A note still waiting to start is dropped; a sounding one fades out.
        source.stop(when <= at ? at : when + CUT_FADE * 6);
      },
    };
  }
}
