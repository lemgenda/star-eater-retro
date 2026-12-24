import { describe, expect, it } from 'vitest';
import { spawnBeam, spawnProjectile } from '../../js/modules/combat/spawn.ts';
import { collect, spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { projectileSystem } from '../../js/modules/combat/projectile-system.ts';
import { spawnEnemyOfType } from '../../js/modules/enemies/director.ts';
import { updateAttack } from '../../js/modules/enemies/attacks.ts';
import { ArenaPresenter } from '../../js/modules/render/arena-presenter.ts';
import { PROJECTILE_COLORS } from '../../js/modules/render/enemy-fire-colours.ts';
import { FirePresenter } from '../../js/modules/render/fire-presenter.ts';
import { beamSprite } from '../../js/modules/render/futuristic-beam-art.ts';
import { drawProjectileArt, projectileArt } from '../../js/modules/render/futuristic-projectile-art.ts';
import { FUTURISTIC_SPRITES } from '../../js/modules/render/futuristic-sprites.ts';
import { DANGER, TELEGRAPH, type DrawFrame } from '../../js/modules/render/presenter.ts';
import type { ShipLook } from '../../js/modules/accounts/ship-look.ts';
import type { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import { VISUAL_STYLE_IDS } from '../../shared/visual-styles.ts';
import { newWorld } from '../helpers/world.ts';
import { STANDARD_WEAPONS } from '../helpers/ship-look.ts';

const noOp = (): void => undefined;

/** A style without a prepared beam image. */
const noArt = { style: 'modern', image: () => null } as unknown as SpriteCache;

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
    const sheets: string[] = [];
    const bitmaps: string[] = [];
    const sprites = {
      style,
      image(name: string) {
        // The player's own effects are asked for too; they are not what this test is about.
        if (!name.startsWith('player-')) sheets.push(name);
        return null;
      },
      get(name: string, color: string, size: number) {
        requests.push({ name, color, size });
        return null;
      },
      pixels(_rows: readonly string[], color: string) {
        bitmaps.push(color);
        return null;
      },
    } as unknown as SpriteCache;
    const look = (): ShipLook => ({ hull: '#ffffff', decal: null, futuristicDesign: 'comet', ...STANDARD_WEAPONS });
    const rec = recordingCanvas();
    const presenter = new FirePresenter(sprites, look);
    presenter.draw(frame(rec.context, world), world);

    // Modern asks for its icons and Retro for its bitmaps, both before the base art.
    const icons = requests.filter((request) => request.name.startsWith('shot-')).map((request) => request.name);
    expect(icons).toEqual(style === 'modern' ? ['shot-meteor', 'shot-big-meteor', 'shot-skull', 'shot-missile'] : []);
    const { meteor, bigMeteor, skull, missile } = PROJECTILE_COLORS;
    expect(bitmaps).toEqual(style === 'retro' ? [meteor, bigMeteor, skull, missile] : []);
    expect(requests.filter((request) => !icons.includes(request.name)).map((request) => [request.name, request.color])).toEqual([
      ['projectile-burst', PROJECTILE_COLORS.burst],
      ['projectile-meteor', PROJECTILE_COLORS.meteor],
      ['projectile-big-meteor', PROJECTILE_COLORS.bigMeteor],
    ]);
    // Only Futuristic has prepared sheets; it asks for them first.
    expect(sheets).toEqual(style === 'futuristic' ? ['projectile-meteor', 'projectile-big-meteor', 'projectile-skull', 'projectile-missile'] : []);
    // Without an image every kind still shows as a high-contrast dot.
    expect(rec.arcs).toHaveLength(kinds.length * 2);
  });

  it('lays the solid body of both flight frames over the hit circle, nose along the heading', () => {
    const boss = (['meteor', 'bigMeteor', 'skull', 'missile'] as const).map((kind) => ({ kind, skin: null }));
    const enemy = ['blue', 'pink', 'silver', 'teal'].map((colour) => ({ kind: 'burst' as const, skin: `enemy-shooter-${colour}` }));
    for (const shot of [...boss, ...enemy]) {
      const art = projectileArt(shot);
      if (art === undefined) throw new Error(`no art for ${shot.skin ?? shot.kind}`);
      expect(FUTURISTIC_SPRITES.has(art.sprite), art.sprite).toBe(true);
      const drawn = (age: number, reducedMotion: boolean) => {
        const call = { at: [] as number[], turn: Number.NaN, box: [] as number[] };
        const ctx = {
          save: noOp,
          restore: noOp,
          translate: (...at: number[]) => { call.at = at; },
          rotate: (angle: number) => { call.turn = angle; },
          drawImage: (_image: unknown, ...box: number[]) => { call.box = box; },
        } as unknown as CanvasRenderingContext2D;
        const sprites = { image: () => ({ naturalWidth: 1536, naturalHeight: 256 }) } as unknown as SpriteCache;
        expect(drawProjectileArt(ctx, sprites, art, { x: 300, y: 200, radius: 12, heading: Math.PI / 2, age }, reducedMotion), art.sprite).toBe(true);
        return call;
      };
      for (const [index, body] of art.flight.entries()) {
        const { at, turn, box } = drawn(index * 0.13, false);
        expect(at, art.sprite).toEqual([300, 200]);
        // The source art flies downward, so a downward shot is turned only where its frame points up.
        expect(turn, art.sprite).toBeCloseTo(body.noseUp === true ? Math.PI : 0);
        const [sx, , , , dx = 0, dy = 0, dw = 0] = box;
        const scale = dw / 256;
        expect(sx, art.sprite).toBe(index * 256);
        expect(dx + body.x * scale, art.sprite).toBeCloseTo(0);
        expect(dy + body.y * scale, art.sprite).toBeCloseTo(0);
        expect(body.r * scale, art.sprite).toBeCloseTo(12);
      }
      expect(drawn(0.13, true).box[0], 'Reduce motion holds the first frame').toBe(0);
    }
  });
});

describe('Futuristic enemy fire in the colour of the ship', () => {
  const { enemiesByIndex } = newWorld().config;
  const firing = (kind: 'burst' | 'beam') => enemiesByIndex.filter((def) => def.attack.kind === kind || def.attack.kind === 'dual');

  it('has prepared art for the shot and the beam of every enemy that fires one', () => {
    expect(firing('burst')).toHaveLength(8);
    expect(firing('beam')).toHaveLength(8);
    for (const def of firing('burst')) {
      const art = projectileArt({ kind: 'burst', skin: def.sprite });
      expect(art?.sprite, def.id).toBe(`shot-${def.sprite.slice(def.sprite.lastIndexOf('-') + 1)}`);
      expect(FUTURISTIC_SPRITES.has(art?.sprite ?? ''), def.id).toBe(true);
    }
    for (const def of firing('beam')) expect(FUTURISTIC_SPRITES.has(beamSprite(def.sprite)), def.id).toBe(true);
    expect(projectileArt({ kind: 'burst', skin: 'enemy-shooter-green' })).toBeUndefined();
  });

  it.each(['burst', 'beam'] as const)('passes the ship that fires on to its %s', (kind) => {
    for (const def of firing(kind)) {
      const world = newWorld();
      world.flow.phase = 'active';
      const enemy = spawnEnemyOfType(world, def.id, false);
      enemy.pos = { x: world.player.pos.x - 100, y: world.player.pos.y };
      Object.assign(enemy.attack, { phase: 'idle', chosen: kind, cooldown: 0, tokenWait: 0 });
      if (def.attack.kind === 'dual') world.rng.chance = () => kind === 'burst';
      for (let i = 0; i < 400 && world.projectiles.length + world.beams.length === 0; i++) updateAttack(world, enemy, 0.01);
      const fired = kind === 'burst' ? world.projectiles : world.beams;
      expect(fired.length, def.id).toBeGreaterThan(0);
      for (const shot of fired) expect(shot.skin, def.id).toBe(def.sprite);
    }
  });

  it('repeats the beam strip over exactly the beam length, its core as wide as the beam', () => {
    const world = newWorld();
    const beam = spawnBeam(world, {
      kind: 'enemy', owner: 1, ownerIsBoss: false, skin: 'enemy-beam-shooter-teal', origin: { x: 10, y: 20 }, angle: 0.5, length: 300, width: 7, hitWidth: 10, telegraph: 0.5, active: 1,
    });
    const asked: string[] = [];
    const tiles: number[][] = [];
    const rec = recordingCanvas();
    const ctx = Object.assign(rec.context, { translate: noOp, rotate: noOp, drawImage: (_i: unknown, ...b: number[]) => { tiles.push(b); } });
    const sprites = { style: 'futuristic', image: (name: string) => { asked.push(name); return { naturalWidth: 256, naturalHeight: 128 }; } } as unknown as SpriteCache;
    const presenter = new ArenaPresenter(sprites);

    presenter.draw(frame(ctx, world), world);
    expect(tiles, 'the telegraph stays a dashed line').toHaveLength(0);
    expect(rec.strokeStyles).toEqual([TELEGRAPH]);

    beam.age = beam.telegraph;
    presenter.draw(frame(ctx, world), world);
    expect(asked).toEqual(['beam-enemy-beam-shooter-teal']);
    // 14 source pixels of core are 7 units, so a tile is 128 units: two whole ones and 44 units of a third.
    expect(tiles.map((t) => [t[4], t[6]])).toEqual([[0, 128], [128, 128], [256, 44]]);
    expect(tiles[2]?.[2]).toBeCloseTo(88);
    expect(tiles[0]?.[5]).toBeCloseTo(-55 / 2);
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
    const presenter = new ArenaPresenter(noArt);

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
    const presenter = new ArenaPresenter(noArt);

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

    // Beside the Santa ship's own red beam an enemy beam is blue.
    rec.strokeStyles.length = 0;
    new ArenaPresenter(noArt, () => true).draw(frame(rec.context, world), world);
    expect(rec.strokeStyles).toEqual(['#4d8dff', '#ffffff']);
  });
});
