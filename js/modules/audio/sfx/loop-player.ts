/**
 * The sounds that go on: engine, brake, shield, beam and alarm. A loop starts
 * when it is first needed, follows its level, and stops once it has been
 * silent for a while.
 */
import { LOOP_IDS, type LoopId } from '../../config/schemas.ts';
import type { SoundLibrary } from './sound-library.ts';

const SMOOTHING_S = 0.06;
/** By then a level that went to nothing is far below hearing. */
const SILENT_S = 0.5;
/** These follow their level in pitch as well. */
const PITCH: Readonly<Partial<Record<LoopId, readonly [number, number]>>> = { engine: [0.8, 0.4], brake: [0.9, 0.2] };

export type LoopLevels = Readonly<Record<LoopId, number>>;

interface Loop {
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
  level: number;
}

export class LoopPlayer {
  readonly #ctx: BaseAudioContext;
  readonly #out: AudioNode;
  readonly #library: Pick<SoundLibrary, 'loop'>;
  readonly #loops = new Map<LoopId, Loop>();

  constructor(ctx: BaseAudioContext, out: AudioNode, library: Pick<SoundLibrary, 'loop'>) {
    this.#ctx = ctx;
    this.#out = out;
    this.#library = library;
  }

  /** The loops that sound now. */
  get playing(): LoopId[] {
    return [...this.#loops.keys()];
  }

  /** Every frame: only a changed level touches the audio engine. */
  set(levels: LoopLevels): void {
    for (const id of LOOP_IDS) {
      const level = Math.max(0, Math.min(1, levels[id]));
      const loop = this.#loops.get(id) ?? (level > 0 ? this.#start(id) : undefined);
      if (loop === undefined || Math.abs(loop.level - level) < (level === 0 ? Number.EPSILON : 0.01)) continue;
      loop.level = level;
      const now = this.#ctx.currentTime;
      loop.gain.gain.setTargetAtTime(level, now, SMOOTHING_S);
      const [low, range] = PITCH[id] ?? [1, 0];
      if (range > 0) loop.source.playbackRate.setTargetAtTime(low + level * range, now, SMOOTHING_S);
      if (level > 0) continue;
      loop.source.stop(now + SILENT_S);
      this.#loops.delete(id);
    }
  }

  #start(id: LoopId): Loop {
    const gain = this.#ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.#out);
    const source = this.#ctx.createBufferSource();
    source.buffer = this.#library.loop(id);
    source.loop = true;
    source.playbackRate.value = PITCH[id]?.[0] ?? 1;
    source.connect(gain);
    source.addEventListener('ended', () => {
      gain.disconnect();
    });
    source.start(this.#ctx.currentTime);
    const loop: Loop = { source, gain, level: 0 };
    this.#loops.set(id, loop);
    return loop;
  }
}
