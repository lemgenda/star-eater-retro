/**
 * Engine hum: the thrust recording looped, its level and pitch following the
 * ship's speed. Silent until the recording has loaded.
 */
const SMOOTHING_S = 0.08;
const QUIET = 0.02;

export class ThrustLoop {
  readonly #ctx: BaseAudioContext;
  readonly #out: AudioNode;
  readonly #gain: number;
  #source: AudioBufferSourceNode | null = null;
  #level: GainNode | null = null;

  constructor(ctx: BaseAudioContext, out: AudioNode, gain: number) {
    this.#ctx = ctx;
    this.#out = out;
    this.#gain = gain;
  }

  get running(): boolean {
    return this.#source !== null;
  }

  /** Starts the loop once the buffer exists; later calls only change its level. */
  set(level: number, buffer: AudioBuffer | null): void {
    const clamped = Math.max(0, Math.min(1, level));
    const now = this.#ctx.currentTime;
    if (this.#source === null) {
      if (buffer === null || clamped < QUIET) return;
      const node = this.#ctx.createGain();
      node.gain.value = 0;
      node.connect(this.#out);
      const source = this.#ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(node);
      source.start(now);
      this.#source = source;
      this.#level = node;
    }
    this.#level?.gain.setTargetAtTime(clamped * this.#gain, now, SMOOTHING_S);
    this.#source.playbackRate.setTargetAtTime(0.85 + clamped * 0.3, now, SMOOTHING_S);
  }

  stop(): void {
    this.#source?.stop();
    this.#level?.disconnect();
    this.#source = null;
    this.#level = null;
  }
}
