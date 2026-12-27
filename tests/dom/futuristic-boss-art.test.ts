/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from 'vitest';
import { spawnBeam, spawnHazard, type HazardSpec } from '../../js/modules/combat/spawn.ts';
import { ArenaPresenter } from '../../js/modules/render/arena-presenter.ts';
import { BOSS_ATTACK_SPRITES } from '../../js/modules/render/boss-attack-sprites.ts';
import { BossPresenter } from '../../js/modules/render/boss-presenter.ts';
import { Effects } from '../../js/modules/render/effects.ts';
import { bossArtIds, drawBossSpiral, drawSummonPod, framesAt, HAZARD_SHEETS } from '../../js/modules/render/futuristic-boss-art.ts';
import { HazardHatch } from '../../js/modules/render/hazard-hatch.ts';
import { DANGER, type DrawFrame, TELEGRAPH } from '../../js/modules/render/presenter.ts';
import type { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import type { BossState, EnemyState, HazardState, World } from '../../js/modules/world/types.ts';
import type { VisualStyleId } from '../../shared/visual-styles.ts';
import { config, newWorld } from '../helpers/world.ts';

const CELL = 512;

interface Picture { readonly name: string; readonly alpha: number; readonly args: readonly number[] }
interface Recorder { readonly ctx: CanvasRenderingContext2D; readonly strokes: string[]; readonly pictures: Picture[] }

/** A canvas that notes the stroke colours and which picture was drawn where, and how strongly. */
function recorder(): Recorder {
  const strokes: string[] = [];
  const pictures: Picture[] = [];
  const target: Record<string, unknown> = { globalAlpha: 1, getTransform: () => ({ a: 1 }) };
  target['drawImage'] = (image: { name: string }, ...args: number[]) => pictures.push({ name: image.name, alpha: Number(target['globalAlpha']), args });
  target['createRadialGradient'] = () => ({ addColorStop: () => undefined });
  const ctx = new Proxy(target, {
    get: (own, key) => (typeof key === 'string' && key in own ? own[key] : () => undefined),
    set: (own, key, value: unknown) => {
      if (key === 'strokeStyle' && typeof value === 'string') strokes.push(value);
      if (typeof key === 'string') own[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, strokes, pictures };
}

const spritesOf = (style: VisualStyleId, loaded = true): SpriteCache =>
  ({
    style,
    get: () => null,
    image: (name: string) => (loaded ? { name, naturalWidth: name.includes('beam') || name.includes('ray') ? 256 : 3072, naturalHeight: name.includes('beam') || name.includes('ray') ? 128 : CELL } : null),
  }) as unknown as SpriteCache;

const frameOf = (rec: Recorder, over: Partial<DrawFrame> = {}): DrawFrame =>
  ({ ctx: rec.ctx, time: 0, dt: 0.1, reducedMotion: false, at: (body) => body.pos, width: 1280, height: 720, ...over });

const presenterOf = (style: VisualStyleId = 'futuristic', loaded = true): ArenaPresenter => new ArenaPresenter(spritesOf(style, loaded), undefined, undefined, new HazardHatch(() => null));

function paint(presenter: ArenaPresenter, world: World, over: Partial<DrawFrame> = {}): Recorder {
  const rec = recorder();
  presenter.draw(frameOf(rec, over), world);
  return rec;
}

const cellsOf = (rec: Recorder): number[] => [...new Set(rec.pictures.map((p) => (p.args[0] ?? 0) / CELL))];

function withHazard(spec: Pick<HazardSpec, 'kind' | 'shape'>, age: number): { readonly world: World; readonly hazard: HazardState } {
  const world = newWorld();
  const hazard = spawnHazard(world, { owner: 1, telegraph: 1, active: 1, ...spec });
  hazard.age = age;
  return { world, hazard };
}

const CLOUD = { kind: 'toxicCloud', shape: { type: 'circle', x: 400, y: 300, r: 90 } } as const;
const SWEEP = { kind: 'sweep', shape: { type: 'band', y: 200, h: 24, gapX: 500, gapW: 140 } } as const;

const bossOf = (id: string, running: string | null = null): BossState => {
  const def = [...config().bosses.values()].find((boss) => boss.id === id);
  if (def === undefined) throw new Error(`no boss ${id}`);
  return { def, running: running === null ? null : { id: running } } as unknown as BossState;
};

describe('prepared art of the boss attacks', () => {
  it('has a file for every effect a boss asks for, and uses every file', () => {
    const asked = new Set([...config().bosses.values()].flatMap((def) => bossArtIds({ def })));
    expect([...asked].sort()).toEqual([...BOSS_ATTACK_SPRITES.keys()].sort());
    for (const sheet of Object.values(HAZARD_SHEETS)) expect(BOSS_ATTACK_SPRITES.has(sheet.sprite), sheet.sprite).toBe(true);
  });

  it('plays the frames in order and stays on the last one', () => {
    expect(framesAt([2, 3, 4], 0)).toEqual({ from: 2, to: 3, mix: 0 });
    expect(framesAt([2, 3, 4], 0.75)).toEqual({ from: 3, to: 4, mix: 0.5 });
    expect(framesAt([2, 3, 4], 5)).toEqual({ from: 4, to: 4, mix: 0 });
  });

  it('shows a faint warning under the warning edge, then the attack with the danger edge', () => {
    const warning = paint(presenterOf(), withHazard(CLOUD, 0.5).world);
    expect(cellsOf(warning)).toEqual([0, 1]);
    expect(Math.max(...warning.pictures.map((p) => p.alpha))).toBeLessThan(0.6);
    expect(warning.strokes).toContain(TELEGRAPH);
    const live = paint(presenterOf(), withHazard(CLOUD, 1.25).world);
    expect(cellsOf(live)).toEqual([2, 3]);
    expect(live.strokes).toContain(DANGER);
  });

  it('fades the last frame out once the hazard is over, and then draws nothing', () => {
    const { world, hazard } = withHazard(CLOUD, 1.9);
    const presenter = presenterOf();
    paint(presenter, world);
    hazard.dead = true;
    world.hazards.length = 0;
    const first = paint(presenter, world);
    const second = paint(presenter, world);
    expect(cellsOf(first)).toEqual([5]);
    expect(second.pictures[0]?.alpha).toBeLessThan(first.pictures[0]?.alpha ?? 0);
    for (let i = 0; i < 4; i++) paint(presenter, world);
    expect(paint(presenter, world).pictures).toEqual([]);
  });

  it('forgets a fading attack when the run ends', () => {
    const { world } = withHazard(CLOUD, 1.9);
    const presenter = presenterOf();
    paint(presenter, world);
    presenter.reset();
    world.hazards.length = 0;
    expect(paint(presenter, world).pictures).toEqual([]);
  });

  it('leaves the gap of the sweep empty', () => {
    const { pictures } = paint(presenterOf(), withHazard(SWEEP, 1.5).world);
    expect(pictures.length).toBeGreaterThan(1);
    // Each side starts at its own origin, so the lengths are what must add up to the walls.
    const drawn = pictures.reduce((sum, p) => sum + (p.args[6] ?? 0), 0);
    expect(drawn).toBeCloseTo(1280 - SWEEP.shape.gapW);
    expect(paint(presenterOf(), withHazard(SWEEP, 0.5).world).pictures).toEqual([]);
  });

  it('draws boss beams only while they hurt, to their real length', () => {
    for (const kind of ['cosmicRay', 'rotLaser'] as const) {
      const world = newWorld();
      const beam = spawnBeam(world, { kind, owner: 1, ownerIsBoss: true, origin: { x: 600, y: 100 }, angle: 1, length: 400, width: 10, hitWidth: 10, telegraph: 1, active: 1 });
      expect(paint(presenterOf(), world).pictures, kind).toEqual([]);
      beam.age = 1.5;
      const { pictures } = paint(presenterOf(), world);
      const along = kind === 'cosmicRay' ? 6 : 7;
      expect(pictures.reduce((sum, p) => sum + (p.args[along] ?? 0), 0), kind).toBeCloseTo(400);
    }
  });

  it('keeps the drawn shapes in the other styles and while an image is missing', () => {
    const { world } = withHazard(CLOUD, 1.5);
    for (const presenter of [presenterOf('modern'), presenterOf('retro'), presenterOf('futuristic', false)]) {
      const rec = paint(presenter, world);
      expect(rec.pictures).toEqual([]);
      expect(rec.strokes).toContain(DANGER);
    }
  });

  it('bursts once around the ship when a warp starts', () => {
    const world = newWorld();
    const presenter = presenterOf();
    world.player.warped = 5;
    expect(paint(presenter, world).pictures.map((p) => p.name)).toContain('boss-fx-cosmic-reality-warp');
    world.player.warped = 4;
    for (let i = 0; i < 10; i++) paint(presenter, world);
    expect(paint(presenter, world).pictures).toEqual([]);
  });

  it('holds still under Reduce motion', () => {
    const early = paint(presenterOf(), withHazard(CLOUD, 1.1).world, { reducedMotion: true });
    const late = paint(presenterOf(), withHazard(CLOUD, 1.8).world, { reducedMotion: true });
    expect(early.pictures).toEqual(late.pictures);
  });

  it('swirls behind a boss only during the death spiral, and hatches only summoned enemies', () => {
    const rec = recorder();
    const sprites = spritesOf('futuristic');
    const at = { x: 100, y: 100 };
    const [enemy] = config().enemies.values();
    if (enemy === undefined) throw new Error('no enemy');
    drawBossSpiral(frameOf(rec), sprites, bossOf('skullReaper', 'skullBarrage'), at);
    drawSummonPod(frameOf(rec), sprites, { summoned: false, def: enemy } satisfies Pick<EnemyState, 'summoned' | 'def'>, at, 0.5);
    expect(rec.pictures).toEqual([]);
    drawBossSpiral(frameOf(rec), sprites, bossOf('skullReaper', 'deathSpiral'), at);
    drawSummonPod(frameOf(rec), sprites, { summoned: true, def: enemy }, at, 0.5);
    expect(rec.pictures.map((p) => p.name)).toEqual(['boss-fx-death-spiral', 'boss-fx-biohazard-summon-pod']);
  });

  it('puts a light behind the bosses of Futuristic only', () => {
    const lit = (style: VisualStyleId): string[] => {
      const rec = recorder();
      const stops: string[] = [];
      Object.assign(rec.ctx, { createRadialGradient: () => ({ addColorStop: (_at: number, color: string) => stops.push(color) }) });
      const world = newWorld();
      const def = config().bosses.get('cosmicHorror');
      if (def === undefined) throw new Error('no boss');
      world.bosses.push({ id: 1, def, pos: { x: 300, y: 200 }, vulnerable: 0, transition: 0, move: { fade: 0 }, running: null, dead: false } as unknown as BossState);
      new BossPresenter(spritesOf(style), new Effects()).draw(frameOf(rec), world);
      return stops;
    };
    expect(lit('futuristic')).toEqual(['#8fa8d873', '#8fa8d82e', '#8fa8d800']);
    expect(lit('retro')).toEqual([]);
    expect(lit('modern')).toEqual([]);
  });
});
