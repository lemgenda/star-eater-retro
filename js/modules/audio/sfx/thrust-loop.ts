/**
 * Original synthesized engine loop. A filtered sawtooth fundamental and a
 * triangle overtone create a warm arcade-engine drone whose pitch and level
 * follow the player's thrust input.
 */
const SMOOTHING_S = 0.08;
const QUIET = 0.02;

export class ThrustLoop {
  readonly #ctx: BaseAudioContext;
  readonly #out: AudioNode;
  readonly #gain: number;
  #source: OscillatorNode | null = null;
  #overtone: OscillatorNode | null = null;
  #filter: BiquadFilterNode | null = null;
  #level: GainNode | null = null;

  constructor(ctx: BaseAudioContext, out: AudioNode, gain: number) {
    this.#ctx = ctx;
    this.#out = out;
    this.#gain = gain;
  }

  get running(): boolean {
    return this.#source !== null;
  }

  set(level: number): void {
    const clamped = Math.max(0, Math.min(1, level));
    const now = this.#ctx.currentTime;
    if (this.#source === null) {
      if (clamped < QUIET) return;
      const output = this.#ctx.createGain();
      output.gain.value = 0;
      output.connect(this.#out);

      const filter = this.#ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 240;
      filter.Q.value = 0.7;
      filter.connect(output);

      const fundamental = this.#ctx.createOscillator();
      fundamental.type = 'sawtooth';
      fundamental.frequency.value = 48;
      fundamental.connect(filter);
      fundamental.start(now);

      const overtone = this.#ctx.createOscillator();
      overtone.type = 'triangle';
      overtone.frequency.value = 96;
      overtone.detune.value = -4;
      overtone.connect(filter);
      overtone.start(now);

      this.#source = fundamental;
      this.#overtone = overtone;
      this.#filter = filter;
      this.#level = output;
    }
    this.#level?.gain.setTargetAtTime(clamped * this.#gain, now, SMOOTHING_S);
    this.#source.frequency.setTargetAtTime(42 + clamped * 54, now, SMOOTHING_S);
    this.#overtone?.frequency.setTargetAtTime(84 + clamped * 108, now, SMOOTHING_S);
    this.#filter?.frequency.setTargetAtTime(180 + clamped * 620, now, SMOOTHING_S);
  }

  stop(): void {
    this.#source?.stop();
    this.#overtone?.stop();
    this.#level?.disconnect();
    this.#source = null;
    this.#overtone = null;
    this.#filter = null;
    this.#level = null;
  }
}
