/**
 * Synthesised effect recipes. Every sound id has one: sounds without a
 * recording always use it, and recorded sounds fall back to it while their
 * file loads or if it fails to load.
 */
import type { SoundId } from '../../config/schemas.ts';

export interface Patch {
  readonly wave: OscillatorType | 'noise';
  readonly from: number;
  readonly to: number;
  readonly duration: number;
  readonly gain: number;
}

const tone = (wave: OscillatorType, from: number, to: number, duration: number, gain: number): Patch => ({
  wave,
  from,
  to,
  duration,
  gain,
});
const noise = (duration: number, gain: number): Patch => ({ wave: 'noise', from: 0, to: 0, duration, gain });

/** Patches of one sound play one after another, each starting at 60% of the previous one. */
export const PATCHES: Readonly<Record<SoundId, readonly Patch[]>> = {
  'player-collect-star': [tone('square', 880, 1320, 0.09, 0.25)],
  'collectable-freeze': [tone('triangle', 1600, 400, 0.4, 0.3)],
  'player-powerup': [tone('square', 440, 880, 0.15, 0.25), tone('square', 660, 1320, 0.25, 0.2)],
  'collectable-purple': [noise(0.5, 0.35)],
  'collectable-life': [tone('triangle', 523, 1046, 0.3, 0.3)],
  'collectable-bomb': [noise(0.25, 0.3), tone('sawtooth', 180, 60, 0.4, 0.3)],
  'collectable-expire': [tone('sine', 500, 250, 0.2, 0.1)],
  'collectable-rare': [tone('triangle', 1568, 1568, 0.08, 0.18), tone('triangle', 2093, 2093, 0.16, 0.16)],
  'combo-up': [tone('square', 1046, 1568, 0.1, 0.16), tone('square', 1318, 1976, 0.12, 0.14)],
  'boss-hit': [tone('sawtooth', 220, 110, 0.18, 0.3)],
  'player-hit': [tone('sawtooth', 300, 80, 0.3, 0.35)],
  'player-die': [noise(0.8, 0.4)],
  'shield-block': [tone('triangle', 320, 160, 0.15, 0.3), noise(0.1, 0.15)],
  'enemy-spawn': [tone('sine', 200, 600, 0.25, 0.15)],
  'enemy-ram': [tone('sawtooth', 140, 420, 0.22, 0.1)],
  'enemy-shoot': [tone('square', 700, 300, 0.08, 0.12)],
  'enemy-laser': [tone('sawtooth', 160, 150, 0.5, 0.1)],
  'enemy-die': [noise(0.2, 0.25)],
  'enemy-frozen': [tone('triangle', 1800, 600, 0.3, 0.22)],
  'power-up-shield': [tone('sine', 300, 900, 0.35, 0.25)],
  'power-up-ion-pulse': [tone('sawtooth', 1200, 100, 0.6, 0.3)],
  'power-up-radar': [tone('sine', 1400, 1400, 0.12, 0.15)],
  'power-up-ready': [tone('sine', 1200, 1600, 0.08, 0.15)],
  'star-power-end': [tone('square', 880, 220, 0.35, 0.18)],
  'player-blaster': [tone('square', 1250, 700, 0.05, 0.1)],
  'player-beam': [tone('sawtooth', 320, 960, 0.3, 0.12), tone('sine', 960, 960, 0.2, 0.08)],
  'beam-locked': [tone('square', 300, 120, 0.4, 0.18), noise(0.2, 0.1)],
  'shield-down': [tone('sine', 900, 300, 0.3, 0.2)],
  'scrap-pickup': [tone('triangle', 1400, 1800, 0.05, 0.12)],
  'mastery-badge': [tone('triangle', 784, 784, 0.1, 0.2), tone('triangle', 1175, 1175, 0.25, 0.2)],
  'collectable-refused': [tone('square', 220, 196, 0.12, 0.15)],
  'boss-intro': [tone('sawtooth', 55, 110, 1.2, 0.35)],
  'boss-laser-charge': [tone('sine', 100, 800, 0.8, 0.2)],
  'boss-laser-fire': [tone('sawtooth', 400, 380, 0.6, 0.2)],
  'boss-meteor': [noise(0.35, 0.25)],
  'boss-spread-fire': [tone('square', 500, 200, 0.2, 0.2)],
  'boss-toxic-release': [noise(0.6, 0.2), tone('sawtooth', 90, 70, 0.6, 0.12)],
  'boss-summon': [tone('sawtooth', 80, 240, 0.6, 0.25)],
  'boss-phase': [tone('sawtooth', 200, 50, 0.7, 0.32), noise(0.5, 0.25)],
  'boss-warp': [
    tone('square', 880, 880, 0.25, 0.15),
    tone('square', 880, 880, 0.25, 0.15),
    tone('square', 1320, 1320, 0.4, 0.18),
  ],
  'boss-vulnerable': [tone('triangle', 600, 1500, 0.2, 0.22), tone('triangle', 900, 2000, 0.25, 0.2)],
  'boss-explode': [noise(1.5, 0.45), tone('sawtooth', 120, 30, 1.5, 0.3)],
  'ui-level-up': [tone('square', 523, 523, 0.12, 0.2), tone('square', 784, 784, 0.25, 0.2)],
  'ui-unlock': [
    tone('square', 523, 523, 0.1, 0.18),
    tone('square', 659, 659, 0.1, 0.18),
    tone('square', 784, 784, 0.1, 0.18),
    tone('square', 1046, 1046, 0.3, 0.2),
  ],
  'ui-checkpoint': [
    tone('triangle', 784, 784, 0.15, 0.22),
    tone('triangle', 1046, 1046, 0.15, 0.22),
    tone('triangle', 1318, 1318, 0.35, 0.22),
  ],
  'ui-game-over': [tone('triangle', 440, 110, 1.2, 0.3)],
  'ui-click': [tone('square', 1000, 1000, 0.03, 0.1)],
  // A latch falling into place: a knock, then the ring of the plate.
  'ui-metal-click': [noise(0.03, 0.22), tone('triangle', 420, 400, 0.05, 0.2), tone('triangle', 2960, 2900, 0.06, 0.09), tone('sine', 1870, 1840, 0.16, 0.08)],
};
