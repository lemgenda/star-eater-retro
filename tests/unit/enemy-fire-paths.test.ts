import { describe, expect, it } from 'vitest';
import { spawnBeam, spawnProjectile } from '../../js/modules/combat/spawn.ts';
import { collect, spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { projectileSystem } from '../../js/modules/combat/projectile-system.ts';
import { spawnEnemyOfType } from '../../js/modules/enemies/director.ts';
import { updateAttack } from '../../js/modules/enemies/attacks.ts';
import { ArenaPresenter } from '../../js/modules/render/arena-presenter.ts';
import { FirePresenter, PROJECTILE_COLORS } from '../../js/modules/render/fire-presenter.ts';
import { DANGER, TELEGRAPH, type DrawFrame } from '../../js/modules/render/presenter.ts';
import type { ShipLook } from '../../js/modules/accounts/ship-look.ts';
import type { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import { VISUAL_STYLE_IDS } from '../../shared/visual-styles.ts';
import { newWorld } from '../helpers/world.ts';

const noOp = (): void => undefined;

interface RecordedCanvas {
  readonly context: CanvasRenderingContext2D;
  readonly arcs: number[];
  readonly strokeStyles: string[];
  readonly lineWidths: number[];
  readonly dashes: number[][];
}

function recordingCanvas(): RecordedCanvas {
  const arcs: number[] = [];
  const strokeStyles: string[] = [];
  const lineWidths: number[] = [];
  const dashes: number[][] = [];
  const assignedProperties: unknown[] = [];
  const context = {
    save: noOp,
    restore: noOp,
    beginPath: noOp,
    arc(_x: number, _y: number, radius: number) {
      arcs.push(radius);
    },
    fill: noOp,
    stroke: noOp,
    moveTo: noOp,
    lineTo: noOp,
    setLineDash(values: number[]) {
      dashes.push([...values]);
    },
    set strokeStyle(value: string) {
      strokeStyles.push(value);
    },
    set lineWidth(value: number) {
      lineWidths.push(value);
    },
    set globalAlpha(value: number) { assignedProperties.push(value); },
    set lineCap(value: CanvasLineCap) { assignedProperties.push(value); },
    set fillStyle(value: string) { assignedProperties.push(value); },
    set globalCompositeOperation(value: GlobalCompositeOperation) { assignedProperties.push(value); },
  } as unknown as CanvasRenderingContext2D;
  return { context, arcs, strokeStyles, lineWidths, dashes };
}

function frame(ctx: CanvasRenderingContext2D, world: ReturnType<typeof newWorld>): DrawFrame {
  return {
    ctx,
    time: 1,
    reducedMotion: false,
    dt: 1 / 60,
    at: (body) => ({ ...body.pos }),
    width: world.config.rules.arena.width,
    height: world.config.rules.arena.height,
  };
}

describe('enemy projectile presentation', () => {
  it.each(VISUAL_STYLE_IDS)('draws every enemy projectile kind through the style sprite cache (%s)', (style) => {
    const world = newWorld();
    const kinds = ['burst', 'meteor', 'bigMeteor', 'skull', 'missile'] as const;
    for (const [index, kind] of kinds.entries()) {
      spawnProjectile(world, {
        kind,
        pos: { x: 100 + index * 30, y: 120 },
        angle: 0,
        speed: 0,
        fromBoss: index >= 2,
      });
    }

    const requests: { name: string; color: string; size: number }[] = [];
    const sprites = {
      style,
      get(name: string, color: string, size: number) {
        requests.push({ name, color, size });
        return null;
      },
    } as unknown as SpriteCache;
    const look = (): ShipLook => ({ hull: '#ffffff', decal: null, futuristicDesign: 'comet' });
    const rec = recordingCanvas();
    const presenter = new FirePresenter(sprites, look);
    presenter.draw(frame(rec.context, world), world);

    expect(requests.map((request) => [request.name, request.color])).toEqual([
      ['projectile-burst', PROJECTILE_COLORS.burst],
      ['projectile-meteor', PROJECTILE_COLORS.meteor],
      ['projectile-big-meteor', PROJECTILE_COLORS.bigMeteor],
    ]);
    // Skull and missile deliberately use the high-contrast procedural fallback.
    expect(rec.arcs).toHaveLength(kinds.length * 2);
  });
});

describe('enemy beam runtime and presentation', () => {
  it('cancels a regular enemy beam immediately when Freeze is collected', () => {
    const world = newWorld();
    world.flow.phase = 'active';
    const enemy = spawnEnemyOfType(world, 'beamShooter.teal', false);
    enemy.pos = { x: world.player.pos.x - 100, y: world.player.pos.y };
    enemy.attack.phase = 'idle';
    enemy.attack.chosen = 'beam';
    enemy.attack.cooldown = 0;
    enemy.attack.tokenWait = 0;

    expect(updateAttack(world, enemy, 0.01)).toBe(true);
    const beam = world.beams[0];
    if (beam === undefined) throw new Error('beam shooter did not create its telegraph beam');
    expect(beam.dead).toBe(false);

    collect(world, spawnCollectable(world, 'greenStar', world.player.pos));

    expect(world.freeze).toBe(world.config.rules.powerups.freeze.duration);
    expect(beam.dead).toBe(true);
    expect(enemy.attack.phase).toBe('recover');
  });

  it('slows rather than cancels a boss-owned beam during Freeze', () => {
    const world = newWorld({ startLevel: 45 });
    const boss = world.bosses[0];
    if (boss === undefined) throw new Error('expected a boss on level 45');
    const beam = spawnBeam(world, {
      kind: 'cosmicRay',
      owner: boss.id,
      ownerIsBoss: true,
      origin: boss.pos,
      angle: 0,
      length: 420,
      width: 14,
      hitWidth: 18,
      telegraph: 0,
      active: 2,
      spin: Math.PI,
    });

    collect(world, spawnCollectable(world, 'greenStar', world.player.pos));
    expect(world.bossSlow).toBe(world.config.rules.powerups.freeze.duration);
    expect(beam.dead).toBe(false);

    projectileSystem.update(world, 0.2);

    expect(beam.dead).toBe(false);
    expect(beam.age).toBeCloseTo(0.2 * world.config.rules.powerups.freeze.bossSlow);
    expect(beam.angle).toBeCloseTo(Math.PI * 0.2 * world.config.rules.powerups.freeze.bossSlow);
  });

  it('starts a configured shooter beam, follows its owner, and ends when the owner disappears', () => {
    const world = newWorld();
    world.flow.phase = 'active';
    const enemy = spawnEnemyOfType(world, 'beamShooter.teal', false);
    enemy.pos = { x: world.player.pos.x - 100, y: world.player.pos.y };
    enemy.attack.phase = 'idle';
    enemy.attack.chosen = 'beam';
    enemy.attack.cooldown = 0;
    enemy.attack.tokenWait = 0;

    expect(updateAttack(world, enemy, 0.01)).toBe(true);
    expect(enemy.attack.phase).toBe('windup');
    const beam = world.beams[0];
    if (beam === undefined) throw new Error('beam shooter did not create its telegraph beam');
    expect(beam.kind).toBe('enemy');
    expect(beam.owner).toBe(enemy.id);
    expect(beam.origin).toEqual(enemy.pos);
    expect(beam.age).toBe(0);

    enemy.pos = { x: enemy.pos.x + 25, y: enemy.pos.y + 10 };
    projectileSystem.update(world, 0.1);
    expect(beam.origin).toEqual(enemy.pos);
    expect(beam.age).toBeCloseTo(0.1);

    enemy.dead = true;
    projectileSystem.update(world, 0.1);
    expect(beam.dead).toBe(true);
  });

  it('renders a boss cosmic ray as a dashed telegraph, then a violet live glow with a white core', () => {
    const world = newWorld();
    const owner = spawnEnemyOfType(world, 'beamShooter.teal', false);
    const beam = spawnBeam(world, {
      kind: 'cosmicRay',
      owner: owner.id,
      ownerIsBoss: true,
      origin: { x: 180, y: 220 },
      angle: Math.PI / 4,
      length: 420,
      width: 14,
      hitWidth: 18,
      telegraph: 0.8,
      active: 1.2,
    });
    const rec = recordingCanvas();
    const presenter = new ArenaPresenter();

    presenter.draw(frame(rec.context, world), world);
    expect(rec.strokeStyles).toEqual([TELEGRAPH]);
    expect(rec.dashes).toEqual([[12, 10]]);
    expect(rec.lineWidths).toEqual([2]);

    beam.age = beam.telegraph;
    rec.strokeStyles.length = 0;
    rec.dashes.length = 0;
    rec.lineWidths.length = 0;
    presenter.draw(frame(rec.context, world), world);
    expect(rec.strokeStyles).toEqual(['#c77dff', '#ffffff']);
    expect(rec.lineWidths).toEqual([beam.width + 6, Math.max(2, beam.width / 2)]);
    expect(rec.dashes).toHaveLength(0);
  });

  it('renders the enemy beam as a dashed warning, then a live danger ray', () => {
    const world = newWorld();
    const owner = spawnEnemyOfType(world, 'beamShooter.teal', false);
    const beam = spawnBeam(world, {
      kind: 'enemy',
      owner: owner.id,
      ownerIsBoss: false,
      origin: { x: 100, y: 120 },
      angle: 0,
      length: 240,
      width: 8,
      hitWidth: 12,
      telegraph: 0.5,
      active: 1,
    });
    const rec = recordingCanvas();
    const presenter = new ArenaPresenter();

    presenter.draw(frame(rec.context, world), world);
    expect(rec.strokeStyles).toEqual([TELEGRAPH]);
    expect(rec.dashes).toEqual([[12, 10]]);

    beam.age = beam.telegraph;
    rec.strokeStyles.length = 0;
    rec.dashes.length = 0;
    rec.lineWidths.length = 0;
    presenter.draw(frame(rec.context, world), world);
    expect(rec.strokeStyles).toEqual([DANGER, '#ffffff']);
    expect(rec.lineWidths).toEqual([beam.width + 6, Math.max(2, beam.width / 2)]);
    expect(rec.dashes).toHaveLength(0);
  });
});
