/**
 * Listens to the music for the display in the cockpit: how loud it is in each
 * of its bands, from the bass to the treble. It hears the music before the
 * volume, so a soft setting still moves the bars.
 */

/** Bars of the music display. */
export const METER_BANDS = 20;

const FFT_SIZE = 2048;
const LOWEST_HZ = 40;
const HIGHEST_HZ = 12_000;
const LOUDEST = 255;
/** Music has far less energy in the treble: the last band is raised by this factor. */
const TREBLE_LIFT = 1.7;

/**
 * The first frequency bin of each band and the end of the last. Bands are
 * equal steps of pitch, but at least one bin wide.
 */
export function bandEdges(bands: number, bins: number, sampleRate: number): number[] {
  const binHz = sampleRate / 2 / bins;
  const edges: number[] = [];
  for (let i = 0; i <= bands; i += 1) {
    const hz = LOWEST_HZ * (HIGHEST_HZ / LOWEST_HZ) ** (i / bands);
    edges.push(Math.min(bins - bands + i, Math.max(Math.round(hz / binHz), (edges.at(-1) ?? 0) + 1)));
  }
  return edges;
}

export class MusicMeter {
  #analyser: AnalyserNode | null = null;
  #bins = new Uint8Array(0);
  #edges: readonly number[] = [];

  attach(ctx: Pick<AudioContext, 'createAnalyser' | 'sampleRate'>, source: AudioNode): void {
    const analyser = ctx.createAnalyser();
    analyser.fftSize = FFT_SIZE;
    analyser.minDecibels = -75;
    analyser.maxDecibels = -18;
    analyser.smoothingTimeConstant = 0.6;
    source.connect(analyser);
    this.#analyser = analyser;
    this.#bins = new Uint8Array(analyser.frequencyBinCount);
    this.#edges = bandEdges(METER_BANDS, analyser.frequencyBinCount, ctx.sampleRate);
  }

  /** Fill `bands` with the loudness of now, 0 to 1. */
  read(bands: number[]): void {
    this.#analyser?.getByteFrequencyData(this.#bins);
    for (let i = 0; i < METER_BANDS; i += 1) {
      let top = 0;
      const end = this.#edges[i + 1] ?? 0;
      for (let bin = this.#edges[i] ?? end; bin < end; bin += 1) top = Math.max(top, this.#bins[bin] ?? 0);
      const lift = 1 + ((TREBLE_LIFT - 1) * i) / (METER_BANDS - 1);
      bands[i] = Math.min(1, (top / LOUDEST) * lift);
    }
  }
}
