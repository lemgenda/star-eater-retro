/**
 * Web Audio synthesiser implementing AudioPort. Replaces the empty audio
 * files (documented deviation, guide D12): every effect is a short
 * procedural patch, music is a small step sequencer.
 */
import { errorContext, logger } from '../core/logger.ts';
import type { AudioPort, Bus, MusicId, SoundId } from './audio-port.ts';

interface Patch {
  readonly wave: OscillatorType | 'noise';
  readonly from: number;
  readonly to: number;
  readonly duration: number;
  readonly gain: number;
}

const PATCHES: Readonly<Record<SoundId, readonly Patch[]>> = {
  'player-collect-star': [{ wave: 'square', from: 880, to: 1320, duration: 0.09, gain: 0.25 }],
  'collectable-freeze': [{ wave: 'triangle', from: 1600, to: 400, duration: 0.4, gain: 0.3 }],
  'player-powerup': [
    { wave: 'square', from: 440, to: 880, duration: 0.15, gain: 0.25 },
    { wave: 'square', from: 660, to: 1320, duration: 0.25, gain: 0.2 },
  ],
  'collectable-purple': [{ wave: 'noise', from: 0, to: 0, duration: 0.5, gain: 0.35 }],
  'collectable-life': [{ wave: 'triangle', from: 523, to: 1046, duration: 0.3, gain: 0.3 }],
  'boss-hit': [{ wave: 'sawtooth', from: 220, to: 110, duration: 0.18, gain: 0.3 }],
  'player-hit': [{ wave: 'sawtooth', from: 300, to: 80, duration: 0.3, gain: 0.35 }],
  'player-die': [{ wave: 'noise', from: 0, to: 0, duration: 0.8, gain: 0.4 }],
  'enemy-spawn': [{ wave: 'sine', from: 200, to: 600, duration: 0.25, gain: 0.15 }],
  'enemy-shoot': [{ wave: 'square', from: 700, to: 300, duration: 0.08, gain: 0.12 }],
  'enemy-laser': [{ wave: 'sawtooth', from: 160, to: 150, duration: 0.5, gain: 0.1 }],
  'enemy-die': [{ wave: 'noise', from: 0, to: 0, duration: 0.2, gain: 0.25 }],
  'power-up-shield': [{ wave: 'sine', from: 300, to: 900, duration: 0.35, gain: 0.25 }],
  'power-up-ion-pulse': [{ wave: 'sawtooth', from: 1200, to: 100, duration: 0.6, gain: 0.3 }],
  'power-up-radar': [{ wave: 'sine', from: 1400, to: 1400, duration: 0.12, gain: 0.15 }],
  'boss-intro': [{ wave: 'sawtooth', from: 55, to: 110, duration: 1.2, gain: 0.35 }],
  'boss-laser-charge': [{ wave: 'sine', from: 100, to: 800, duration: 0.8, gain: 0.2 }],
  'boss-laser-fire': [{ wave: 'sawtooth', from: 400, to: 380, duration: 0.6, gain: 0.2 }],
  'boss-meteor': [{ wave: 'noise', from: 0, to: 0, duration: 0.35, gain: 0.25 }],
  'boss-spread-fire': [{ wave: 'square', from: 500, to: 200, duration: 0.2, gain: 0.2 }],
  'boss-toxic-release': [{ wave: 'noise', from: 0, to: 0, duration: 0.6, gain: 0.2 }],
  'boss-explode': [
    { wave: 'noise', from: 0, to: 0, duration: 1.5, gain: 0.45 },
    { wave: 'sawtooth', from: 120, to: 30, duration: 1.5, gain: 0.3 },
  ],
  'ui-level-up': [
    { wave: 'square', from: 523, to: 523, duration: 0.12, gain: 0.2 },
    { wave: 'square', from: 784, to: 784, duration: 0.25, gain: 0.2 },
  ],
  'ui-game-over': [{ wave: 'triangle', from: 440, to: 110, duration: 1.2, gain: 0.3 }],
  'ui-click': [{ wave: 'square', from: 1000, to: 1000, duration: 0.03, gain: 0.1 }],
};

const MUSIC: Readonly<Record<MusicId, { notes: readonly number[]; step: number; wave: OscillatorType }>> = {
  'ui-space-ambience': { notes: [220, 0, 330, 0, 262, 0, 392, 0], step: 0.5, wave: 'triangle' },
  'boss-theme': { notes: [110, 110, 131, 110, 147, 110, 131, 165], step: 0.18, wave: 'square' },
  'ui-final-theme': { notes: [262, 330, 392, 523, 392, 330], step: 0.3, wave: 'triangle' },
};

const MAX_VOICES = 24;

export class SynthAudio implements AudioPort {
  #ctx: AudioContext | null = null;
  #master: GainNode | null = null;
  #buses: Partial<Record<Bus, GainNode>> = {};
  #volumes: Record<Bus, number> = { music: 0.5, sfx: 0.7 };
  #muted = false;
  #noise: AudioBuffer | null = null;
  #voices = 0;
  #music: { id: MusicId; timer: ReturnType<typeof setInterval> } | null = null;

  async unlock(): Promise<void> {
    if (this.#ctx === null) {
      if (typeof AudioContext === 'undefined') {
        logger.warning('audio.unsupported');
        return;
      }
      const ctx = new AudioContext();
      this.#ctx = ctx;
      this.#master = ctx.createGain();
      this.#master.connect(ctx.destination);
      for (const bus of ['music', 'sfx'] as const) {
        const g = ctx.createGain();
        g.gain.value = this.#volumes[bus];
        g.connect(this.#master);
        this.#buses[bus] = g;
      }
      this.#applyMute();
      this.#noise = this.#makeNoise(ctx);
    }
    try {
      await this.#ctx.resume();
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      logger.warning('audio.resumeFailed', errorContext(error));
    }
  }

  #makeNoise(ctx: AudioContext): AudioBuffer {
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  #applyMute(): void {
    if (this.#master !== null) this.#master.gain.value = this.#muted ? 0 : 1;
  }

  #voice(patch: Patch, bus: Bus, rate: number, volume: number, at: number): void {
    const ctx = this.#ctx;
    const out = this.#buses[bus];
    if (ctx === null || out === undefined || this.#voices >= MAX_VOICES) return;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(patch.gain * volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + patch.duration);
    gain.connect(out);
    let source: AudioScheduledSourceNode;
    if (patch.wave === 'noise') {
      const node = ctx.createBufferSource();
      node.buffer = this.#noise;
      node.playbackRate.value = rate;
      source = node;
    } else {
      const osc = ctx.createOscillator();
      osc.type = patch.wave;
      osc.frequency.setValueAtTime(patch.from * rate, at);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, patch.to * rate), at + patch.duration);
      source = osc;
    }
    source.connect(gain);
    this.#voices += 1;
    source.addEventListener('ended', () => {
      this.#voices -= 1;
      gain.disconnect();
    });
    source.start(at);
    source.stop(at + patch.duration + 0.02);
  }

  play(id: SoundId, opts: { rate?: number; volume?: number } = {}): void {
    const ctx = this.#ctx;
    if (ctx === null) return;
    let at = ctx.currentTime;
    for (const patch of PATCHES[id]) {
      this.#voice(patch, 'sfx', opts.rate ?? 1, opts.volume ?? 1, at);
      at += patch.duration * 0.6;
    }
  }

  playMusic(id: MusicId | null): void {
    if (this.#music?.id === id) return;
    if (this.#music !== null) clearInterval(this.#music.timer);
    this.#music = null;
    const ctx = this.#ctx;
    if (id === null || ctx === null) return;
    const track = MUSIC[id];
    let step = 0;
    const timer = setInterval(() => {
      const note = track.notes[step % track.notes.length] ?? 0;
      step += 1;
      if (note > 0) {
        this.#voice({ wave: track.wave, from: note, to: note, duration: track.step * 0.9, gain: 0.12 }, 'music', 1, 1, ctx.currentTime);
      }
    }, track.step * 1000);
    this.#music = { id, timer };
  }

  setMuted(muted: boolean): void {
    this.#muted = muted;
    this.#applyMute();
  }

  setVolume(bus: Bus, value: number): void {
    this.#volumes[bus] = value;
    const node = this.#buses[bus];
    if (node !== undefined) node.gain.value = value;
  }
}
