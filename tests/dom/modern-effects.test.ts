/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShipLook } from '../../js/modules/accounts/ship-look.ts';
import { AssetRegistry } from '../../js/modules/render/asset-registry.ts';
import { EFFECT_CAPS, Effects } from '../../js/modules/render/effects.ts';
import { Exhaust } from '../../js/modules/render/exhaust.ts';
import { ModernEffectBoxes, type EffectView } from '../../js/modules/render/modern-effect-boxes.ts';
import { effectsOver, effectsUnder } from '../../js/modules/render/modern-effect-views.ts';
import { collectableGlow, glowsUnder } from '../../js/modules/render/modern-glow-views.ts';
// Loaded up front, so no test waits for its import.
import '../../js/modules/render/modern-object-layer.ts';
import { brakeViews, shieldViews, shipEffects } from '../../js/modules/render/modern-ship-effects.ts';
import type { DrawFrame } from '../../js/modules/render/presenter.ts';
import { Renderer } from '../../js/modules/render/renderer.ts';
import { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import type { World } from '../../js/modules/world/types.ts';
import { installCanvas, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { STANDARD_WEAPONS } from '../helpers/ship-look.ts';
import { newWorld } from '../helpers/world.ts';

const LOOK: ShipLook = { hull: '#daa520', decal: '#ffffff', futuristicDesign: 'white', ...STANDARD_WEAPONS };
const AT = { x: 100, y: 50 };

const frame = (over: Partial<DrawFrame> = {}): DrawFrame => ({
  ctx: installCanvas().context, time: 0, dt: 0.016, reducedMotion: false, at: (body) => body.pos, width: 1280, height: 720, ...over,
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('boxes of the Modern effects', () => {
  const disc: EffectView = { shape: 'disc', color: 'rgb(255, 0, 0)', at: AT, width: 40 };
  const shown = (host: HTMLElement): HTMLElement[] => [...host.querySelectorAll<HTMLElement>('.modern-effect')].filter((box) => !box.hidden);

  it('places a shape by its centre and uses its element again', () => {
    const host = document.createElement('div');
    const boxes = new ModernEffectBoxes(host, 'under');
    boxes.render([disc, disc], { scale: 2, x: 10, y: 20 });
    const [first] = shown(host);
    expect(shown(host)).toHaveLength(2);
    expect(first?.style.width).toBe('80px');
    expect(first?.style.transform).toContain('translate(170.00px, 80.00px)');
    boxes.render([], { scale: 2, x: 10, y: 20 });
    expect(shown(host)).toHaveLength(0);
    boxes.render([disc], { scale: 2, x: 10, y: 20 });
    expect(shown(host)).toEqual([first]);
    expect(host.childElementCount).toBe(2);
  });

  it('centres the line of a ring on its circle', () => {
    const host = document.createElement('div');
    new ModernEffectBoxes(host, 'over').render([{ shape: 'ring', color: 'red', at: AT, width: 40, line: 4 }], { scale: 1, x: 0, y: 0 });
    expect(shown(host)[0]?.style.width).toBe('44px');
    expect(shown(host)[0]?.style.borderWidth).toBe('4px');
  });
});

describe('explosions, sprays and rings of Modern', () => {
  it('shows an explosion as a few shapes that open from the middle and leave nothing behind', () => {
    const fx = new Effects();
    fx.blast(AT, 'fire', 120, 0.5);
    expect(effectsUnder(fx, false).map((view) => view.shape)).toEqual(['shell', 'shell', 'star', 'star']);
    fx.update(0.35);
    expect(effectsUnder(fx, false).map((view) => view.shape)).toEqual(['shell', 'shell']);
    fx.update(0.2);
    expect(effectsUnder(fx, false)).toHaveLength(0);
  });

  it('gives the Purple Star its own colours and leaves projectile hits to Futuristic', () => {
    const fx = new Effects();
    fx.blast(AT, 'fire', 120, 0.5);
    fx.blast(AT, 'plasma', 120, 0.5);
    const colors = effectsUnder(fx, false).map((view) => view.color);
    expect(new Set(colors).size).toBe(8);
    fx.clear();
    fx.blast(AT, { sprite: 'x', flight: [0.5], hit: [0.5], size: 1, turn: 0 } as never, 20, 0.5);
    expect(effectsUnder(fx, false)).toHaveLength(0);
  });

  it('turns each burst into one spray, and keeps their number in bounds', () => {
    const fx = new Effects();
    fx.burst(AT, '#ff8844', 18, 180);
    fx.burst(AT, '#cfe8ff', 5, 120);
    expect(effectsOver(fx, false).map((view) => view.shape)).toEqual(['splintersMany', 'splintersFew']);
    for (let i = 0; i < 100; i++) fx.burst(AT, '#fff', 1, 10);
    expect(fx.sprays).toHaveLength(EFFECT_CAPS.sprays);
    fx.update(1);
    expect(fx.sprays).toHaveLength(0);
  });

  it('only fades with Reduce motion', () => {
    const fx = new Effects();
    fx.blast(AT, 'fire', 120, 0.5);
    fx.burst(AT, '#ff8844', 18, 180);
    const scales = (): (number | undefined)[] => [...effectsUnder(fx, true).slice(0, 2), ...effectsOver(fx, true)].map((view) => view.scale);
    const before = scales();
    fx.update(0.2);
    expect(scales()).toEqual(before);
  });
});

describe('the light of collectables and black holes in Modern', () => {
  const item = { id: 1, kind: 'goldStar', pos: AT, age: 2, fadeIn: 0 } as const;

  it('puts two discs in the colour of the item around it, dimmer while it fades in', () => {
    const views = collectableGlow(item, 14, true);
    expect(views.map((view) => [view.shape, view.color])).toEqual([['disc', '#ffd700'], ['disc', '#ffd700']]);
    expect(views[0]?.at).toEqual(AT);
    const faint = collectableGlow({ ...item, fadeIn: 0.3 }, 14, true);
    expect(faint[0]?.opacity).toBeCloseTo((views[0]?.opacity ?? 0) * 0.4);
  });

  it('gives an Azure Bomb its target ring, except with Reduce motion', () => {
    const bomb = { ...item, kind: 'azureBomb' } as const;
    expect(collectableGlow(bomb, 14, false).map((view) => view.shape)).toEqual(['disc', 'disc', 'ring']);
    expect(collectableGlow(bomb, 14, true).map((view) => view.shape)).toEqual(['disc', 'disc']);
  });

  it('shows a black hole while it is live, as wide as it pulls, and below the items', () => {
    const world = newWorld();
    const hole = { id: 5, kind: 'blackHole', shape: { type: 'circle', x: 300, y: 200, r: 90 }, telegraph: 1, active: 3, age: 0.5, dead: false };
    world.hazards.push(hole as never);
    world.collectables.push({ ...item, life: 5, dead: false });
    expect(glowsUnder(frame(), world)).toHaveLength(2);
    hole.age = 1.5;
    const views = glowsUnder(frame(), world);
    expect(views).toHaveLength(6);
    expect(views[0]).toMatchObject({ shape: 'disc', width: 180 });
    expect(views[3]?.color).toBe('#000000');
    expect(views[4]?.color).toBe('#ffd700');
  });
});

describe('the ship of Modern', () => {
  const ship = (change: (world: World) => void, over: Partial<DrawFrame> = {}, exhaust = new Exhaust()): ReturnType<typeof shipEffects> => {
    const world = newWorld();
    change(world);
    return shipEffects(frame(over), world, LOOK, exhaust);
  };

  it('has a shield that thins with its points and is gone without them', () => {
    const line = (integrity: number): number => shieldViews(AT, 40, '#daa520', 5, integrity, 1, 0)[2]?.line ?? 0;
    expect(line(1)).toBeGreaterThan(line(0.3));
    expect(shieldViews(AT, 40, '#daa520', 5, 0, 1, 0)).toHaveLength(0);
    expect(ship(() => undefined).over).toHaveLength(0);
    const rings = ship((world) => { Object.assign(world.powers.shield, { status: 'active', remaining: 9 }); }).over;
    expect(rings.every((view) => view.shape === 'ring')).toBe(true);
    expect(rings[2]?.color).toBe('#daa520');
  });

  it('brakes with a jet on each side, ahead of the nose', () => {
    expect(brakeViews(AT, 0, 0, 48, 0)).toHaveLength(0);
    const jets = brakeViews(AT, Math.PI / 2, 1, 48, 0);
    expect(jets.every((jet) => jet.at.y > AT.y && jet.angle === Math.PI / 2)).toBe(true);
    expect(jets.map((jet) => Math.sign(jet.at.x - AT.x))).toEqual([1, 1, -1, -1]);
  });

  it('hides the jets, but not the shield, while the ship blinks', () => {
    const hit = (world: World): void => {
      Object.assign(world.player, { braking: 1, sinceHit: 0 });
      Object.assign(world.powers.shield, { status: 'active', remaining: 9 });
    };
    expect(ship(hit, { time: 0 }).over.some((view) => view.shape === 'jet')).toBe(false);
    expect(ship(hit, { time: 0 }).over.some((view) => view.shape === 'ring')).toBe(true);
    expect(ship(hit, { time: 0.25 }).over.some((view) => view.shape === 'jet')).toBe(true);
  });

  it('shines with Star Power, standing still with Reduce motion, and glows after a pickup', () => {
    const star = (world: World): void => { world.player.starPower = 6; };
    const rays = (over: Partial<DrawFrame>): EffectView | undefined => ship(star, over).under.find((view) => view.shape === 'rays');
    expect(rays({ time: 1 })?.angle).not.toBe(rays({ time: 2 })?.angle);
    expect(rays({ time: 1, reducedMotion: true })).toEqual(rays({ time: 2, reducedMotion: true }));
    expect(ship((world) => { world.player.glow = 1; }).under.map((view) => view.shape)).toEqual(['disc', 'disc']);
  });

  it('leaves sparks behind while it burns, and nothing at all once it is lost', () => {
    const exhaust = new Exhaust();
    exhaust.update({ pos: AT, vel: { x: 0, y: 0 }, facing: 0, thrust: 1, nozzle: 20, gravity: { x: 0, y: 0 } }, 0.05);
    expect(ship(() => undefined, {}, exhaust).under).toHaveLength(exhaust.particles.length);
    expect(ship((world) => { world.player.lives = 0; }, {}, exhaust)).toEqual({ under: [], over: [] });
  });
});

describe('the effects of the ship in the renderer', () => {
  beforeEach(() => {
    loadIndexHtml();
  });

  it('come from the page alone, over and under the ship, once their module is there', async () => {
    const recording = installCanvas();
    const cache = new SpriteCache(new AssetRegistry({}, {}));
    await cache.load('modern');
    const renderer = new Renderer(byId('arena', HTMLCanvasElement), cache, new Effects(), () => LOOK);
    const world = newWorld();
    Object.assign(world.player, { braking: 1, thrust: 0, starPower: 6 });
    Object.assign(world.powers.shield, { status: 'active', remaining: 9 });
    await vi.waitFor(() => {
      renderer.render(world, 1, 0);
      expect(document.querySelectorAll('.modern-object-layer')).toHaveLength(2);
    });
    recording.calls.length = 0;
    renderer.render(world, 1, 0);
    expect(recording.calls).not.toContain('createLinearGradient');
    const [under, over] = document.querySelectorAll('.modern-object-layer');
    expect(under?.nextElementSibling?.id).toBe('arena');
    expect(under?.querySelector('[data-shape="rays"]')).not.toBeNull();
    expect(over?.previousElementSibling?.id).toBe('arena');
    expect(over?.querySelectorAll('[data-shape="jet"]')).toHaveLength(4);
    expect(over?.querySelectorAll('[data-shape="ring"]')).toHaveLength(4);
    renderer.dispose();
    expect(document.querySelector('.modern-object-layer')).toBeNull();
  });
});
