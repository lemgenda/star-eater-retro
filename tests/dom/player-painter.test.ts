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

function paint(hull: string): string[] {
  installCanvas();
  const sprites = new LoadedSprites();
  const painter = new PlayerPainter(sprites, new Exhaust(), () => ({ hull, decal: null, futuristicDesign: 'white' }));
  const world = newWorld();
  const ctx = document.createElement('canvas').getContext('2d');
  if (ctx === null) throw new Error('no context');
  painter.draw({ ctx, time: 0, reducedMotion: false }, world, world.player.pos, false);
  return sprites.tints;
}

describe('PlayerPainter hull outline', () => {
  it('requests a light outline behind a custom hull too dark for the arena', () => {
    const dark = paint('#030414');
    expect(dark).toContain('player-avatar:#030414');
    expect(dark).toContain('player-avatar:#eaf8f8');
  });

  it('does not request an outline for a palette hull', () => {
    const gold = paint('#dcc300');
    expect(gold).toContain('player-avatar:#dcc300');
    expect(gold).not.toContain('player-avatar:#eaf8f8');
  });
});
