/** Futuristic explosions: which events start one, and which strip frame is drawn. */
import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../js/modules/core/event-bus.ts';
import { BLAST_ART, BlastPresenter, blastFrame } from '../../js/modules/render/blast-presenter.ts';
import { EFFECT_CAPS, Effects, WRECK_TIME, type Blast } from '../../js/modules/render/effects.ts';
import type { DrawFrame } from '../../js/modules/render/presenter.ts';
import type { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import type { GameEvents } from '../../js/modules/world/events.ts';

const blast = (life: number, max = 0.6): Blast => ({ kind: 'fire', x: 100, y: 80, size: 60, life, max });

function presented(style: string, effects: Effects, reducedMotion = false, strip: object | null = { naturalHeight: 256 }): number[][] {
  const drawImage = vi.fn();
  const ctx = { save: vi.fn(), restore: vi.fn(), drawImage, globalAlpha: 1 };
  const sprites = { style, image: () => strip } as unknown as SpriteCache;
  new BlastPresenter(sprites, effects).draw({ ctx, reducedMotion } as unknown as DrawFrame);
  return drawImage.mock.calls.map((call) => call.slice(1) as number[]);
}

describe('explosion events', () => {
  it('starts a fire blast per kill and a plasma blast for a Purple Star kill, where the enemy was', () => {
    const effects = new Effects();
    const events = new EventBus<GameEvents>();
    const off = effects.connect(events, () => ({ x: 0, y: 0 }));
    events.emit('enemy:killed', { id: 1, type: 'shooter.blue', points: 5, cause: 'starPower', pos: { x: 10, y: 20 } });
    events.emit('enemy:killed', { id: 2, type: 'shooter.blue', points: 5, cause: 'purpleStar', pos: { x: 30, y: 40 } });
    expect(effects.blasts.map(({ kind, x, y }) => ({ kind, x, y }))).toEqual([
      { kind: 'fire', x: 10, y: 20 },
      { kind: 'plasma', x: 30, y: 40 },
    ]);
    off();
    effects.update(1);
    expect(effects.blasts).toEqual([]);
  });

  it('ends a boss wreck in one blast larger than the boss, and clears with the run', () => {
    const effects = new Effects();
    effects.bossDeath('meteorCommander', { x: 5, y: 6 }, 100);
    for (let t = 0; t <= WRECK_TIME + 0.02; t += 0.05) effects.update(0.05);
    expect(effects.blasts.filter((b) => b.size > 100 && b.x === 5 && b.y === 6)).toHaveLength(1);
    effects.clear();
    expect(effects.blasts).toEqual([]);
  });

  it('keeps the newest blasts at the cap', () => {
    const effects = new Effects();
    for (let i = 0; i < EFFECT_CAPS.blasts + 5; i++) effects.blast({ x: i, y: 0 }, 'fire', 10, 1);
    expect(effects.blasts).toHaveLength(EFFECT_CAPS.blasts);
    expect(effects.blasts.at(-1)?.x).toBe(EFFECT_CAPS.blasts + 4);
  });
});

describe('explosion frames', () => {
  it('plays every frame once, in order', () => {
    const shown = Array.from({ length: 60 }, (_, i) => blastFrame(blast(0.6 - i * 0.01), 6, false).index);
    expect([...new Set(shown)]).toEqual([0, 1, 2, 3, 4, 5]);
    expect(shown).toEqual([...shown].sort((a, b) => a - b));
    expect(blastFrame(blast(0), 6, false).index).toBe(5);
  });

  it('fades one still frame with Reduce motion', () => {
    const start = blastFrame(blast(0.6), 6, true);
    const late = blastFrame(blast(0.1), 6, true);
    expect(late.index).toBe(start.index);
    expect(late.alpha).toBeLessThan(start.alpha);
  });

  it('draws the frame with its own centre on the blast', () => {
    const effects = new Effects();
    effects.blasts.push(blast(0.45));
    const [call] = presented('futuristic', effects);
    const centre = BLAST_ART.fire.centres[1] ?? Number.NaN;
    expect(call?.slice(0, 4)).toEqual([256, 0, 256, 256]);
    expect((call?.[4] ?? 0) + centre * 60).toBeCloseTo(100);
    expect((call?.[5] ?? 0) + 30).toBeCloseTo(80);
  });

  it('draws nothing in the other styles or before the strip has loaded', () => {
    const effects = new Effects();
    effects.blasts.push(blast(0.45));
    expect(presented('retro', effects)).toEqual([]);
    expect(presented('modern', effects)).toEqual([]);
    expect(presented('futuristic', effects, false, null)).toEqual([]);
  });
});
