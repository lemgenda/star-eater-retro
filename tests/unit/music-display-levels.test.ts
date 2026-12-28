import { describe, expect, it } from 'vitest';
import { bandEdges, METER_BANDS } from '../../js/modules/audio/music/music-meter.ts';
import { BOSS_IDS } from '../../js/modules/config/schemas.ts';
import { BarLevels } from '../../js/modules/ui/music-display/bar-levels.ts';
import { displayState } from '../../js/modules/ui/music-display/display-state.ts';

describe('music display: bands', () => {
  it.each([8000, 44_100, 48_000, 96_000])('gives every band bins of its own at %i Hz', (rate) => {
    const edges = bandEdges(METER_BANDS, 1024, rate);
    expect(edges).toHaveLength(METER_BANDS + 1);
    for (let i = 1; i < edges.length; i += 1) expect(edges[i]).toBeGreaterThan(edges[i - 1] ?? 0);
    expect(edges.at(-1)).toBeLessThanOrEqual(1024);
  });
});

describe('music display: bars', () => {
  it('rise at once and fall slowly, the caps slower still', () => {
    const levels = new BarLevels(2);
    levels.step([1, 0.5], 0.016);
    expect(levels.bars).toEqual([1, 0.5]);
    levels.step([0, 0], 0.1);
    expect(levels.bars[0]).toBeCloseTo(0.74);
    expect(levels.caps[0]).toBeCloseTo(0.93);
    for (let i = 0; i < 40; i += 1) levels.step([0, 0], 0.1);
    expect([...levels.bars, ...levels.caps]).toEqual([0, 0, 0, 0]);
  });

  it('stay low in the pause', () => {
    const levels = new BarLevels(1);
    levels.step([1], 0.016, 0.35);
    expect(levels.bars).toEqual([0.35]);
  });
});

describe('music display: words', () => {
  const heard = { paused: false, silent: false } as const;

  it('names the piece and turns to alarm for every boss', () => {
    expect(displayState({ ...heard, piece: 'main' })).toMatchObject({ name: 'music.main', tone: 'calm', tempoOf: 'main' });
    expect(displayState({ ...heard, piece: 'endless' })).toMatchObject({ name: 'music.survival', tone: 'calm' });
    for (const boss of BOSS_IDS) {
      expect(displayState({ ...heard, piece: `boss.${boss}` })).toMatchObject({ name: 'music.boss', tone: 'alarm', tempoOf: `boss.${boss}` });
    }
  });

  it('is quiet in the pause, and silent without sound or music', () => {
    expect(displayState({ piece: 'slow', paused: true, silent: false })).toMatchObject({ name: 'music.paused', tone: 'quiet', silent: false });
    expect(displayState({ piece: 'level', paused: false, silent: true })).toMatchObject({ name: 'music.muted', silent: true });
    expect(displayState({ ...heard, piece: null })).toMatchObject({ name: 'music.muted', silent: true });
  });
});
