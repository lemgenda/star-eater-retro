/**
 * Original procedural sound design for every gameplay sound event.
 *
 * These recipes are synthesized at runtime with Web Audio oscillators,
 * filtered noise, frequency sweeps, and short layered envelopes. No imported
 * recordings or third-party audio samples are required.
 */
import type { SoundId } from '../../config/schemas.ts';

export interface Patch {
  readonly wave: OscillatorType | 'noise';
  readonly from: number;
  readonly to: number;
  readonly duration: number;
  readonly gain: number;
  readonly filter?: BiquadFilterType;
  readonly filterHz?: number;
  readonly detune?: number;
}

const tone = (
  wave: OscillatorType,
  from: number,
  to: number,
  duration: number,
  gain: number,
  filter?: BiquadFilterType,
  filterHz?: number,
  detune?: number,
): Patch => ({
  wave, from, to, duration, gain,
  ...(filter === undefined ? {} : { filter }),
  ...(filterHz === undefined ? {} : { filterHz }),
  ...(detune === undefined ? {} : { detune }),
});
const noise = (
  duration: number,
  gain: number,
  filter: BiquadFilterType = 'lowpass',
  filterHz = 900,
): Patch => ({ wave: 'noise', from: 0, to: 0, duration, gain, filter, filterHz });

/** Patches in one cue play sequentially, with a slight overlap. */
export const PATCHES: Readonly<Record<SoundId, readonly Patch[]>> = {
  'player-collect-star': [
    tone('triangle', 880, 1320, 0.09, 0.2, 'highpass', 500),
    tone('sine', 1320, 1760, 0.12, 0.17, 'highpass', 700),
    tone('triangle', 1760, 2093, 0.16, 0.14, 'highpass', 900),
  ],
  'collectable-freeze': [
    tone('sine', 1760, 1180, 0.18, 0.16, 'highpass', 700),
    tone('triangle', 1180, 520, 0.32, 0.13, 'highpass', 500, -9),
    noise(0.24, 0.08, 'highpass', 2600),
  ],
  'player-powerup': [
    tone('square', 440, 660, 0.12, 0.13, 'lowpass', 2400),
    tone('triangle', 660, 990, 0.16, 0.16, 'lowpass', 3000),
    tone('sine', 990, 1480, 0.22, 0.14, 'highpass', 600),
  ],
  'collectable-purple': [
    tone('sawtooth', 180, 720, 0.28, 0.11, 'bandpass', 850, -18),
    noise(0.3, 0.12, 'bandpass', 1200),
    tone('sine', 720, 360, 0.22, 0.1, 'lowpass', 900),
  ],
  'collectable-life': [
    tone('triangle', 523, 784, 0.12, 0.16, 'highpass', 500),
    tone('triangle', 784, 1046, 0.14, 0.17, 'highpass', 600),
    tone('sine', 1046, 1568, 0.28, 0.14, 'highpass', 800),
  ],
  'collectable-bomb': [
    noise(0.16, 0.1, 'highpass', 3200),
    tone('sawtooth', 210, 75, 0.34, 0.2, 'lowpass', 500),
    noise(0.24, 0.16, 'lowpass', 260),
  ],
  'collectable-expire': [tone('sine', 660, 260, 0.24, 0.1, 'lowpass', 900)],
  'collectable-rare': [
    tone('triangle', 1568, 1568, 0.08, 0.15, 'highpass', 900),
    tone('triangle', 2093, 2093, 0.16, 0.15, 'highpass', 1100),
  ],
  'combo-up': [
    tone('square', 1046, 1568, 0.1, 0.13, 'lowpass', 2600),
    tone('square', 1318, 1976, 0.12, 0.12, 'lowpass', 3000),
  ],
  'boss-hit': [
    noise(0.12, 0.2, 'lowpass', 420),
    tone('sawtooth', 190, 62, 0.24, 0.24, 'lowpass', 650, -12),
  ],
  'player-hit': [
    noise(0.18, 0.2, 'bandpass', 900),
    tone('sawtooth', 280, 72, 0.28, 0.22, 'lowpass', 420),
  ],
  'player-die': [
    noise(0.7, 0.24, 'lowpass', 700),
    tone('sawtooth', 440, 55, 0.82, 0.22, 'lowpass', 500),
    tone('triangle', 220, 38, 0.72, 0.12, 'lowpass', 180),
  ],
  'shield-block': [
    tone('triangle', 420, 180, 0.14, 0.18, 'bandpass', 1300),
    noise(0.1, 0.12, 'highpass', 2200),
  ],
  'enemy-spawn': [tone('sine', 180, 520, 0.24, 0.12, 'bandpass', 700)],
  'enemy-ram': [
    noise(0.12, 0.14, 'lowpass', 500),
    tone('sawtooth', 120, 360, 0.2, 0.1, 'lowpass', 700),
  ],
  'enemy-shoot': [
    tone('square', 780, 300, 0.07, 0.12, 'highpass', 650),
    noise(0.045, 0.045, 'highpass', 1800),
  ],
  'enemy-laser': [
    tone('sawtooth', 210, 165, 0.34, 0.1, 'bandpass', 520, 7),
    tone('sine', 420, 330, 0.28, 0.07, 'lowpass', 700),
  ],
  'enemy-die': [
    noise(0.18, 0.14, 'bandpass', 1100),
    tone('triangle', 560, 110, 0.2, 0.12, 'lowpass', 800),
  ],
  'enemy-frozen': [
    tone('triangle', 1800, 1200, 0.13, 0.13, 'highpass', 900),
    tone('sine', 1200, 620, 0.22, 0.12, 'highpass', 700),
    noise(0.16, 0.07, 'highpass', 2800),
  ],
  'power-up-shield': [
    tone('sine', 320, 640, 0.18, 0.14, 'lowpass', 1500),
    tone('triangle', 640, 960, 0.2, 0.14, 'bandpass', 1800),
    tone('sine', 960, 1280, 0.24, 0.1, 'highpass', 700),
  ],
  'power-up-ion-pulse': [
    tone('sawtooth', 1320, 140, 0.48, 0.16, 'lowpass', 1200, 12),
    noise(0.28, 0.08, 'bandpass', 1500),
  ],
  'power-up-radar': [
    tone('sine', 1480, 1480, 0.08, 0.15, 'bandpass', 1900),
    tone('sine', 1480, 1480, 0.08, 0.09, 'bandpass', 1900),
  ],
  'power-up-ready': [tone('sine', 1100, 1650, 0.1, 0.14, 'highpass', 700)],
  'star-power-end': [tone('square', 880, 220, 0.36, 0.15, 'lowpass', 1500)],
  'player-blaster': [
    tone('square', 1420, 620, 0.055, 0.1, 'highpass', 500),
    tone('triangle', 700, 420, 0.07, 0.045, 'lowpass', 1200),
  ],
  'player-beam': [
    tone('sawtooth', 260, 760, 0.28, 0.1, 'bandpass', 900),
    tone('sine', 760, 980, 0.24, 0.09, 'lowpass', 1600),
  ],
  'beam-locked': [
    tone('square', 300, 110, 0.28, 0.14, 'lowpass', 900),
    noise(0.14, 0.08, 'bandpass', 600),
  ],
  'shield-down': [
    tone('sine', 980, 300, 0.3, 0.16, 'lowpass', 1100),
    tone('triangle', 490, 150, 0.32, 0.07, 'lowpass', 500),
  ],
  'scrap-pickup': [
    tone('triangle', 1360, 1780, 0.055, 0.1, 'highpass', 700),
    tone('sine', 1780, 2050, 0.06, 0.07, 'highpass', 900),
  ],
  'mastery-badge': [
    tone('triangle', 784, 784, 0.12, 0.15, 'highpass', 700),
    tone('triangle', 1175, 1175, 0.16, 0.14, 'highpass', 800),
    tone('sine', 1568, 1568, 0.2, 0.12, 'highpass', 900),
  ],
  'collectable-refused': [tone('square', 240, 190, 0.14, 0.13, 'lowpass', 900)],
  'boss-intro': [
    tone('sawtooth', 48, 92, 0.72, 0.2, 'lowpass', 260, -8),
    tone('triangle', 92, 46, 0.78, 0.13, 'lowpass', 420),
    noise(0.5, 0.08, 'lowpass', 180),
  ],
  'boss-laser-charge': [
    tone('sine', 90, 920, 0.72, 0.14, 'bandpass', 1200),
    tone('triangle', 180, 1840, 0.62, 0.07, 'highpass', 800),
  ],
  'boss-laser-fire': [
    noise(0.08, 0.12, 'highpass', 2400),
    tone('sawtooth', 520, 220, 0.34, 0.17, 'lowpass', 900),
    tone('sine', 220, 110, 0.26, 0.1, 'lowpass', 600),
  ],
  'boss-meteor': [
    noise(0.34, 0.2, 'lowpass', 520),
    tone('sawtooth', 280, 48, 0.42, 0.14, 'lowpass', 360, -14),
  ],
  'boss-spread-fire': [
    tone('square', 680, 260, 0.12, 0.11, 'lowpass', 1400),
    tone('square', 520, 200, 0.13, 0.1, 'lowpass', 1200),
    noise(0.12, 0.07, 'highpass', 1800),
  ],
  'boss-toxic-release': [
    noise(0.42, 0.16, 'bandpass', 520),
    tone('sawtooth', 110, 68, 0.48, 0.1, 'lowpass', 320),
  ],
  'boss-summon': [
    tone('sawtooth', 72, 260, 0.48, 0.16, 'lowpass', 520),
    tone('sine', 144, 520, 0.44, 0.1, 'bandpass', 700),
    noise(0.2, 0.07, 'lowpass', 360),
  ],
  'boss-warp': [
    tone('square', 880, 440, 0.18, 0.12, 'bandpass', 1400),
    tone('sine', 440, 1320, 0.28, 0.13, 'highpass', 700),
    tone('triangle', 1320, 880, 0.2, 0.09, 'lowpass', 1800),
  ],
  'boss-phase': [
    tone('sawtooth', 220, 52, 0.62, 0.2, 'lowpass', 600),
    noise(0.42, 0.15, 'lowpass', 300),
  ],
  'boss-vulnerable': [
    tone('triangle', 620, 1480, 0.18, 0.16, 'highpass', 650),
    tone('triangle', 930, 1860, 0.24, 0.13, 'highpass', 800),
  ],
  'boss-explode': [
    noise(0.95, 0.28, 'lowpass', 720),
    tone('sawtooth', 150, 28, 1.05, 0.24, 'lowpass', 360),
    tone('triangle', 76, 24, 0.92, 0.13, 'lowpass', 180),
  ],
  'ui-level-up': [
    tone('square', 523, 523, 0.1, 0.14, 'lowpass', 2200),
    tone('square', 784, 784, 0.12, 0.14, 'lowpass', 2600),
    tone('triangle', 1046, 1046, 0.22, 0.12, 'highpass', 800),
  ],
  'ui-unlock': [
    tone('square', 523, 523, 0.09, 0.12, 'lowpass', 2200),
    tone('square', 659, 659, 0.09, 0.12, 'lowpass', 2400),
    tone('square', 784, 784, 0.09, 0.12, 'lowpass', 2600),
    tone('triangle', 1046, 1046, 0.26, 0.14, 'highpass', 700),
  ],
  'ui-checkpoint': [
    tone('triangle', 784, 784, 0.13, 0.14, 'highpass', 700),
    tone('triangle', 1046, 1046, 0.13, 0.14, 'highpass', 800),
    tone('sine', 1318, 1318, 0.3, 0.12, 'highpass', 900),
  ],
  'ui-game-over': [
    tone('triangle', 440, 330, 0.34, 0.17, 'lowpass', 1200),
    tone('triangle', 330, 220, 0.38, 0.15, 'lowpass', 900),
    tone('sine', 220, 110, 0.58, 0.14, 'lowpass', 600),
  ],
};
