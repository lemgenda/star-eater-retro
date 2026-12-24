/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBoss } from '../../js/modules/bosses/boss-system.ts';
import { spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { bossDef } from '../../js/modules/config/game-config.ts';
import { spawnEnemyOfType } from '../../js/modules/enemies/director.ts';
import { assetRegistry } from '../../js/modules/render/asset-registry.ts';
import { Effects } from '../../js/modules/render/effects.ts';
import { objectPicture } from '../../js/modules/render/modern-object-art.ts';
import { ModernObjectLayer } from '../../js/modules/render/modern-object-layer.ts';
import type { DrawFrame } from '../../js/modules/render/presenter.ts';
import { Renderer } from '../../js/modules/render/renderer.ts';
import { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import type { World } from '../../js/modules/world/types.ts';
import { installCanvas, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { STANDARD_WEAPONS } from '../helpers/ship-look.ts';
import { config, newWorld } from '../helpers/world.ts';

beforeEach(() => {
  loadIndexHtml();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const PLACE = { scale: 0.5, x: 10, y: 20 };

const frame = (over: Partial<DrawFrame> = {}): DrawFrame => ({
  ctx: installCanvas().context, time: 0, dt: 0.016, reducedMotion: true, at: (body) => body.pos, width: 1280, height: 720, ...over,
});

/** A world with one Gold Star, one enemy that has arrived, and one boss. */
function scene(): World {
  const world = newWorld();
  world.enemies.length = 0;
  world.collectables.length = 0;
  spawnCollectable(world, 'goldStar', { x: 200, y: 100 });
  const [type] = world.config.enemies.keys();
  if (type === undefined) throw new Error('no enemy');
  const enemy = spawnEnemyOfType(world, type, false);
  Object.assign(enemy, { spawning: 0, pos: { x: 400, y: 300 }, heading: 1 });
  world.bosses.push(createBoss(world, bossDef(world.config, 'skullReaper'), false, 0, 1));
  return world;
}

function layerWith(): ModernObjectLayer {
  installCanvas();
  return new ModernObjectLayer(byId('arena', HTMLCanvasElement), (id, color) => `data:,${id}${color}`);
}

const node = (kind: string): HTMLImageElement => {
  const found = document.querySelector<HTMLImageElement>(`[data-object^="${kind}-"]`);
  if (found === null) throw new Error(`No ${kind} in the layer`);
  return found;
};
const count = (): number => document.querySelectorAll('.modern-object').length;

describe('Modern object layer', () => {
  it('shows each object once, at its place and size on the page, and keeps its element', () => {
    const layer = layerWith();
    const world = scene();
    layer.render(frame(), world, [], PLACE);
    expect(count()).toBe(3);
    const enemy = node('enemy');
    const def = world.enemies[0]?.def;
    if (def === undefined) throw new Error('no enemy');
    const size = def.size * PLACE.scale;
    expect(parseFloat(enemy.style.width)).toBeCloseTo(size, 1);
    expect(enemy.style.transform).toBe(`translate(${(10 + 200 - size / 2).toFixed(2)}px, ${(20 + 150 - size / 2).toFixed(2)}px) rotate(1.0000rad) scale(1.000)`);
    const pips = document.querySelector<HTMLImageElement>('.modern-pips')?.src ?? '';
    expect(decodeURIComponent(pips).split('<path')).toHaveLength(def.pips + 1);
    for (const enemyState of world.enemies) enemyState.pos = { x: 500, y: 300 };
    layer.render(frame(), world, [], PLACE);
    expect(node('enemy')).toBe(enemy);
    expect(enemy.style.transform).toContain(`translate(${(10 + 250 - size / 2).toFixed(2)}px`);
  });

  it('colours frozen enemies, hides arriving ones and fades a hidden boss', () => {
    const layer = layerWith();
    const world = scene();
    world.freeze = 1;
    for (const boss of world.bosses) boss.move.fade = 1;
    layer.render(frame(), world, [], PLACE);
    expect(node('enemy').src).toContain('#9fdfff');
    expect(node('boss').style.opacity).toBe('0.35');
    for (const enemy of world.enemies) enemy.spawning = 1;
    layer.render(frame(), world, [], PLACE);
    expect(node('enemy').style.opacity).toBe('0');
  });

  it('takes away what is gone, and blinks a collectable at the end of its life', () => {
    const layer = layerWith();
    const world = scene();
    layer.render(frame(), world, [], PLACE);
    for (const enemy of world.enemies) enemy.dead = true;
    for (const item of world.collectables) item.life = 0.5;
    layer.render(frame({ time: 0 }), world, [], PLACE);
    expect(count()).toBe(1);
    layer.render(frame({ time: 0.25 }), world, [], PLACE);
    expect(count()).toBe(2);
    layer.clear();
    expect(count()).toBe(0);
    layer.dispose();
    expect(document.querySelector('.modern-object-layer')).toBeNull();
  });

  it('gives a star its glint only while it twinkles, and takes it away with the star', () => {
    const layer = layerWith();
    const world = scene();
    const [star] = world.collectables;
    if (star === undefined) throw new Error('no star');
    const glint = (): HTMLElement | null => document.querySelector<HTMLElement>('.modern-glint');
    layer.render(frame(), world, [], PLACE);
    expect(glint()).toBeNull();
    for (star.age = 1; glint() === null && star.age < 4; star.age += 0.1) layer.render(frame({ reducedMotion: false }), world, [], PLACE);
    expect(Number(glint()?.style.opacity)).toBeGreaterThan(0);
    star.dead = true;
    layer.render(frame(), world, [], PLACE);
    expect(glint()).toBeNull();
  });

  it('tumbles a wreck in one element, and holds it still with reduced motion', () => {
    const layer = layerWith();
    const world = scene();
    const effects = new Effects();
    effects.bossDeath('skullReaper', { x: 300, y: 240 }, 80);
    const [wreck] = effects.wrecks;
    if (wreck === undefined) throw new Error('no wreck');
    layer.render(frame({ reducedMotion: false }), world, effects.wrecks, PLACE);
    const first = node('wreck');
    expect(first.src).toContain('#ffffff');
    wreck.age = wreck.duration / 2;
    layer.render(frame({ reducedMotion: false }), world, effects.wrecks, PLACE);
    expect(node('wreck')).toBe(first);
    expect(parseFloat(first.style.width)).toBeLessThan(40);
    expect(first.style.transform).not.toContain('rotate(0.0000rad)');
    layer.render(frame(), world, effects.wrecks, PLACE);
    expect(first.style.transform).toContain('rotate(0.0000rad)');
  });
});

describe('Modern art', () => {
  it('has a picture in the asked colour for every enemy, boss and collectable', () => {
    const { enemies, bosses, rules } = config();
    const ids = [...enemies.values(), ...bosses.values(), ...Object.values(rules.collectables.kinds)].map((def) => def.sprite);
    for (const id of new Set(ids)) {
      const picture = objectPicture(id, '#123456');
      expect(picture, id).toMatch(/^data:image\/svg\+xml,/u);
      expect(decodeURIComponent(picture ?? ''), id).toContain('fill="#123456"');
      expect(objectPicture(id, '#123456')).toBe(picture);
    }
    expect(objectPicture('no-such-picture', '#fff')).toBeNull();
  });

  it('loads no raster picture as an object of Modern', async () => {
    const urls = [...(await assetRegistry.resolve('modern')).values(), ...(await assetRegistry.choices('modern')).values()];
    expect(urls.length).toBeGreaterThan(40);
    expect(urls.filter((url) => !/\.svg(?:$|\?)|^data:image\/svg/u.test(url))).toEqual([]);
  });
});

describe('renderer in Modern', () => {
  it('moves the objects from the canvas to the page once the art is there, and back for another style', async () => {
    installCanvas();
    const cache = new SpriteCache();
    const load = async (style: 'modern' | 'retro'): Promise<void> => {
      await cache.load(style);
    };
    vi.stubGlobal('Image', class { decode = (): Promise<void> => Promise.resolve(); });
    await load('modern');
    const renderer = new Renderer(byId('arena', HTMLCanvasElement), cache, new Effects(), () => ({ hull: '#daa520', decal: '#ffffff', futuristicDesign: 'white', ...STANDARD_WEAPONS }));
    const world = scene();
    const under = document.querySelector<HTMLCanvasElement>('.modern-under-canvas');
    renderer.render(world, 1, 0);
    expect(under?.hidden).toBe(true);
    expect(count()).toBe(0);
    await vi.waitFor(() => {
      renderer.render(world, 1, 0);
      expect(count()).toBe(3);
    });
    expect(under?.hidden).toBe(false);
    await load('retro');
    renderer.render(world, 1, 0);
    expect(count()).toBe(0);
    expect(under?.hidden).toBe(true);
    renderer.dispose();
  });
});
