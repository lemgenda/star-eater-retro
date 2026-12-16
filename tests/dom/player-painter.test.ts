/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from 'vitest';
import { Exhaust } from '../../js/modules/render/exhaust.ts';
import { PlayerPainter } from '../../js/modules/render/player-painter.ts';
import { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import { installCanvas } from '../helpers/dom-doubles.ts';
import { newWorld } from '../helpers/world.ts';

/** A sprite cache that always has the sprite, recording each tint it is asked for. */
class LoadedSprites extends SpriteCache {
  readonly tints: string[] = [];

  // These outline tests cover the shaded Modern hull sprite path. Retro now
  // draws its hull directly with canvas primitives and must not request it.
  override get style() {
    return 'modern' as const;
  }

  override get(name: string, color: string): HTMLCanvasElement {
    this.tints.push(`${name}:${color}`);
    return document.createElement('canvas');
  }
}

function paint(hull: string): { tints: string[]; drawImage: number } {
  const rec = installCanvas();
  const sprites = new LoadedSprites();
  const painter = new PlayerPainter(sprites, new Exhaust(), () => ({ hull, decal: null, futuristicDesign: 'white' }));
  const world = newWorld();
  const ctx = document.createElement('canvas').getContext('2d');
  if (ctx === null) throw new Error('no context');
  painter.draw({ ctx, time: 0, reducedMotion: false }, world, world.player.pos, false);
  return { tints: sprites.tints, drawImage: rec.calls.filter((c) => c === 'drawImage').length };
}

describe('PlayerPainter hull outline', () => {
  it('draws a light outline behind a custom hull too dark for the arena', () => {
    const dark = paint('#030414');
    expect(dark.tints).toContain('player-avatar:#eaf8f8');
    expect(dark.drawImage).toBe(6);
  });

  it('draws a palette hull without an outline', () => {
    const gold = paint('#dcc300');
    expect(gold.tints).not.toContain('player-avatar:#eaf8f8');
    expect(gold.drawImage).toBe(2);
  });
});
