/** Futuristic explosions: which events start one, and which strip frame is drawn. */
import { describe, expect, it, vi } from 'vitest';
import { collisionSystem } from '../../js/modules/combat/collision-system.ts';
import { spawnProjectile } from '../../js/modules/combat/spawn.ts';
import { EventBus } from '../../js/modules/core/event-bus.ts';
import { BLAST_ART, BlastPresenter, blastFrame } from '../../js/modules/render/blast-presenter.ts';
import { EFFECT_CAPS, Effects, WRECK_TIME, type Blast } from '../../js/modules/render/effects.ts';
import type { DrawFrame } from '../../js/modules/render/presenter.ts';
import type { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import { starBlasterSystem } from '../../js/modules/weapons/star-blaster.ts';
import type { GameEvents } from '../../js/modules/world/events.ts';
import type { World } from '../../js/modules/world/types.ts';
import { newWorld } from '../helpers/world.ts';

const blast = (life: number, max = 0.6): Blast => ({ kind: 'fire', x: 100, y: 80, size: 60, angle: 0, life, max });

function presented(style: string, effects: Effects, reducedMotion = false, strip: object | null = { naturalHeight: 256 }): number[][] {
  const drawImage = vi.fn();
  const ctx = { save: vi.fn(), restore: vi.fn(), translate: vi.fn(), rotate: vi.fn(), drawImage, globalAlpha: 1 };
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
    const shown = Array.from({ length: 60 }, (_, i) => blastFrame(blast(0.6 - i * 0.01), BLAST_ART.fire, false).index);
    expect([...new Set(shown)]).toEqual([0, 1, 2, 3, 4, 5]);
    expect(shown).toEqual([...shown].sort((a, b) => a - b));
    expect(blastFrame(blast(0), BLAST_ART.fire, false).index).toBe(5);
  });

  it('fades one still frame with Reduce motion', () => {
    const start = blastFrame(blast(0.6), BLAST_ART.fire, true);
    const late = blastFrame(blast(0.1), BLAST_ART.fire, true);
    expect(late.index).toBe(start.index);
    expect(late.alpha).toBeLessThan(start.alpha);
  });

  it('draws the frame with its own centre on the blast', () => {
    const effects = new Effects();
    effects.blasts.push(blast(0.45));
    const [call] = presented('futuristic', effects);
    const centre = BLAST_ART.fire.centres[1] ?? Number.NaN;
    expect(call?.slice(0, 4)).toEqual([256, 0, 256, 256]);
    // The context is moved to the blast first.
    expect((call?.[4] ?? Number.NaN) + centre * 60).toBeCloseTo(0);
    expect((call?.[5] ?? Number.NaN) + 30).toBeCloseTo(0);
  });

  it('draws nothing in the other styles or before the strip has loaded', () => {
    const effects = new Effects();
    effects.blasts.push(blast(0.45));
    expect(presented('retro', effects)).toEqual([]);
    expect(presented('modern', effects)).toEqual([]);
    expect(presented('futuristic', effects, false, null)).toEqual([]);
  });
});

describe('projectile hits', () => {
  const hitAt = { radius: 8, pos: { x: 10, y: 20 }, heading: Math.PI / 2 };

  it('plays the four hit frames of the sheet of the shot, after its two flight frames', () => {
    const effects = new Effects();
    const events = new EventBus<GameEvents>();
    const off = effects.connect(events, () => ({ x: 0, y: 0 }));
    events.emit('projectile:hit', { kind: 'burst', skin: 'enemy-destroyer-teal', ...hitAt });
    off();
    const cells = new Set<number>();
    while (effects.blasts.length > 0) {
      expect(effects.blasts[0]).toMatchObject({ kind: { sprite: 'shot-teal' }, x: 10, y: 20, angle: 0 });
      cells.add((presented('futuristic', effects)[0]?.[0] ?? Number.NaN) / 256);
      effects.update(0.01);
    }
    expect([...cells]).toEqual([2, 3, 4, 5]);
  });

  it('shows no hit for a shot without a sheet', () => {
    const effects = new Effects();
    const events = new EventBus<GameEvents>();
    const off = effects.connect(events, () => ({ x: 0, y: 0 }));
    events.emit('projectile:hit', { kind: 'burst', skin: null, ...hitAt });
    off();
    expect(effects.blasts).toEqual([]);
  });

  it('reports a hit on the ship, its shield and by a StarBlaster shot, but not a cleared projectile', () => {
    const hits = (act: (world: World) => void): number => {
      const world = newWorld();
      world.flow.phase = 'active';
      world.enemies.length = 0;
      world.player.invulnerable = 0;
      spawnProjectile(world, { kind: 'burst', pos: { ...world.player.pos }, angle: 0, speed: 0, fromBoss: false, skin: 'enemy-shooter-blue' });
      const seen: unknown[] = [];
      world.events.on('projectile:hit', (e) => { seen.push(e); });
      act(world);
      world.events.flush();
      if (seen.length > 0) expect(seen[0]).toMatchObject({ kind: 'burst', skin: 'enemy-shooter-blue', pos: world.projectiles[0]?.pos });
      expect(world.projectiles[0]?.dead).toBe(true);
      return seen.length;
    };
    expect(hits((world) => { collisionSystem.update(world, 0.01); })).toBe(1);
    expect(hits((world) => {
      world.powers.shield.status = 'active';
      collisionSystem.update(world, 0.01);
    })).toBe(1);
    expect(hits((world) => {
      const shot = world.projectiles[0];
      if (shot === undefined) throw new Error('no projectile');
      shot.pos = { x: 100, y: 100 };
      world.playerShots.push({ id: 9999, pos: { x: 100, y: 100 }, vel: { x: 0, y: 0 }, life: 1, damage: 1, dead: false });
      starBlasterSystem.update(world, 0.01);
    })).toBe(1);
    expect(hits((world) => { for (const shot of world.projectiles) shot.dead = true; })).toBe(0);
  });
});
