/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createBoss } from '../../js/modules/bosses/boss-system.ts';
import { bossDef } from '../../js/modules/config/game-config.ts';
import type { Body, BossState, World } from '../../js/modules/world/types.ts';
import { Effects } from '../../js/modules/render/effects.ts';
// Loaded up front, so no test waits for its import.
import '../../js/modules/render/modern-object-layer.ts';
import { ModernEffectsLayer } from '../../js/modules/render/modern-effects-layer.ts';
import { OverlayPresenter } from '../../js/modules/render/overlay-presenter.ts';
import { Renderer } from '../../js/modules/render/renderer.ts';
import { RetroHudLayer } from '../../js/modules/render/retro-hud-layer.ts';
import { AssetRegistry } from '../../js/modules/render/asset-registry.ts';
import { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { installCanvas, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { newWorld } from '../helpers/world.ts';
import type { ShipLook } from '../../js/modules/accounts/ship-look.ts';
import { STANDARD_WEAPONS } from '../helpers/ship-look.ts';

const look = (): ShipLook => ({ hull: '#daa520', decal: '#ffffff', futuristicDesign: 'white', ...STANDARD_WEAPONS });

beforeEach(() => {
  loadIndexHtml();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** The strongest screen shake moves the picture this far (`renderer.ts`). */
const SHAKE_REACH = 10;

const sprites = (): SpriteCache => new SpriteCache(new AssetRegistry({}, {}));

const installCss = (...files: string[]): void => {
  const style = document.createElement('style');
  style.textContent = files.map((file) => readFileSync(join(process.cwd(), 'css/components', file), 'utf8')).join('\n');
  document.head.append(style);
};

describe('Modern effects layer', () => {
  it('renders SVG cues and effects, clears hidden worlds, and disposes safely', () => {
    installCanvas();
    const canvas = byId('arena', HTMLCanvasElement);
    const effects = new Effects();
    const layer = new ModernEffectsLayer(canvas, look);
    const world = newWorld();
    effects.popup({ x: 140, y: 200 }, '+10');
    effects.hitTint = 0.5;
    layer.render(world, effects, 1280, 720, 1, false);

    const host = canvas.parentElement?.querySelector('.modern-effects-layer');
    const svg = host?.querySelector('svg');
    expect(host?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('viewBox')).toBe('0 0 1280 720');
    expect(svg?.querySelector('text')?.textContent).toBe('+10');
    expect(svg?.querySelector('rect[fill="#ff283c"]')).not.toBeNull();
    layer.render(null, effects, 1280, 720, 1, false);
    expect(svg?.childElementCount).toBe(0);
    layer.dispose();
    layer.dispose();
    layer.render(world, effects, 1280, 720, 1, false);
    expect(canvas.parentElement?.querySelector('.modern-effects-layer')).toBeNull();
  });

  it('converts hit events into presentation effects without changing world state', () => {
    installCanvas();
    const world = newWorld();
    const effects = new Effects();
    const disconnect = effects.connect(world.events, () => world.player.pos);
    world.events.emit('player:hit', { livesLeft: world.player.lives, source: 'projectile', hullDestroyed: false });
    expect(effects.hitTint).toBe(1);
    expect(effects.particles.length).toBeGreaterThan(0);
    const layer = new ModernEffectsLayer(byId('arena', HTMLCanvasElement), look);
    layer.render(world, effects, 1280, 720, 1, true);
    expect(document.querySelector('.modern-effects-layer rect[fill="#ff283c"]')).not.toBeNull();
    disconnect();
    layer.dispose();
  });

  it('keeps notices and cutscenes above full-arena SVG effects', () => {
    installCanvas();
    installCss('style-modern.css', 'cutscene.css', 'hud-cues.css');
    document.body.dataset['style'] = 'modern';
    const canvas = byId('arena', HTMLCanvasElement);
    const layer = new ModernEffectsLayer(canvas, look);
    const world = newWorld();
    const effects = new Effects();
    effects.hitTint = 1;
    effects.flash = 1;
    layer.render(world, effects, 1280, 720, 1, false);

    const host = canvas.nextElementSibling;
    const cutscene = byId('cutscene', HTMLElement);
    const notice = byId('notice', HTMLElement);
    if (host === null) throw new Error('Modern effects host was not inserted');
    expect(host.classList.contains('modern-effects-layer')).toBe(true);
    expect(host.nextElementSibling).toBe(cutscene);
    expect(cutscene.nextElementSibling).toBe(notice);
    expect(getComputedStyle(host).zIndex).toBe('auto');
    expect(getComputedStyle(host).pointerEvents).toBe('none');
    expect(getComputedStyle(cutscene).zIndex).toBe('auto');
    expect(host.querySelector('rect[fill="#ff283c"]')).not.toBeNull();
    expect(host.querySelector('rect[fill="#fff"]')).not.toBeNull();
    layer.dispose();
  });

  it('tints past every edge of the field, so screen shake never bares a strip', () => {
    const rec = installCanvas();
    const canvas = byId('arena', HTMLCanvasElement);
    const layer = new ModernEffectsLayer(canvas, look);
    const world = newWorld();
    const effects = new Effects();
    effects.hitTint = 1;
    effects.flash = 1;
    const covers = (x: number, y: number, width: number, height: number): boolean =>
      x <= -SHAKE_REACH && y <= -SHAKE_REACH && x + width >= 1280 + SHAKE_REACH && y + height >= 720 + SHAKE_REACH;

    layer.render(world, effects, 1280, 720, 1, false);
    const rects = [...document.querySelectorAll('.modern-effects-layer rect:is([fill="#ff283c"], [fill="#fff"])')];
    const side = (rect: Element, name: string): number => Number(rect.getAttribute(name));
    expect(rects.map((rect) => covers(side(rect, 'x'), side(rect, 'y'), side(rect, 'width'), side(rect, 'height')))).toEqual([true, true]);
    layer.dispose();

    const fill = vi.fn<CanvasRenderingContext2D['fillRect']>();
    const ctx = new Proxy(rec.context, {
      get: (target, key): unknown => (key === 'fillRect' ? fill : Reflect.get(target, key)),
      set: (target, key, value) => Reflect.set(target, key, value),
    });
    const frame = { ctx, time: 0, dt: 0, reducedMotion: false, at: (body: Body) => body.pos, width: 1280, height: 720 };
    new OverlayPresenter(effects).draw(frame, world);
    expect(fill.mock.calls.filter((call) => covers(...call))).toHaveLength(2);
  });
});

const WORLD_EFFECTS: Readonly<Record<string, (world: World, boss: BossState, effects: Effects) => void>> = {
  'purple wave': (world) => {
    world.purpleWaves.push({ origin: { x: 640, y: 360 }, radius: 90, maxRadius: 180 });
  },
  'ion ring': (world) => {
    world.powers.ring = { origin: { x: 900, y: 500 }, radius: 80, maxRadius: 160, age: 0.1, pulseId: 1, expand: 0.4, damage: 0, push: 0, secondary: false };
  },
  'boss glow': (_world, boss) => {
    boss.vulnerable = 1;
  },
  'boss transition ring': (_world, boss) => {
    boss.transition = 1;
  },
  wreck: (_world, _boss, effects) => {
    effects.bossDeath('theMachine', { x: 500, y: 300 }, 80);
    effects.particles.length = 0;
    effects.rings.length = 0;
    effects.shake = 0;
  },
};

describe('world effect ownership', () => {
  const bossWorld = (): { world: World; boss: BossState } => {
    const world = newWorld();
    const boss = createBoss(world, bossDef(world.config, 'theMachine'), false, 0, 1);
    boss.pos = { x: 300, y: 200 };
    boss.prev = { x: 280, y: 180 };
    return { world, boss };
  };

  for (const style of ['retro', 'modern', 'futuristic'] as const) {
    for (const [name, turnOn] of Object.entries(WORLD_EFFECTS)) {
      it(`paints the ${name} once in ${style}`, async () => {
        const recording = installCanvas();
        const cache = sprites();
        await cache.load(style);
        const effects = new Effects();
        const { world, boss } = bossWorld();
        const renderer = new Renderer(byId('arena', HTMLCanvasElement), cache, effects, look);
        const svg = document.querySelector('.modern-effects-layer svg');
        const frame = (): { canvas: string[]; svg: number } => {
          recording.calls.length = 0;
          renderer.render(world, 1, 0);
          return { canvas: [...recording.calls], svg: (svg?.childElementCount ?? 0) + document.querySelectorAll('.modern-object').length };
        };
        if (style === 'modern') {
          await vi.waitFor(() => {
            frame();
            expect(document.querySelector<HTMLElement>('.modern-under-canvas')?.hidden).toBe(false);
          });
        }
        // The first frame also paints the sprites once for the cache.
        frame();
        const plain = frame();
        turnOn(world, boss, effects);
        const shown = frame();
        if (style === 'modern') {
          expect(shown.canvas).toEqual(plain.canvas);
          expect(shown.svg).toBeGreaterThan(plain.svg);
          expect(svg?.querySelectorAll('linearGradient, radialGradient')).toHaveLength(0);
        } else {
          expect(shown.canvas.length).toBeGreaterThan(plain.canvas.length);
          expect(shown.svg).toBe(0);
        }
        renderer.dispose();
      });
    }
  }

  it('keeps Modern boss effects on the drawn boss, between steps and under screen shake', async () => {
    installCanvas();
    vi.spyOn(Math, 'random').mockReturnValue(1);
    const cache = sprites();
    await cache.load('modern');
    const effects = new Effects();
    const { world, boss } = bossWorld();
    boss.transition = 1;
    effects.shake = 1;
    const renderer = new Renderer(byId('arena', HTMLCanvasElement), cache, effects, look);
    renderer.render(world, 0.5, 0);
    const svg = document.querySelector('.modern-effects-layer svg');
    const ring = svg?.querySelector('circle');
    expect([ring?.getAttribute('cx'), ring?.getAttribute('cy')]).toEqual(['290', '190']);
    expect(svg?.getAttribute('viewBox')).toBe('-10 -10 1280 720');
    renderer.dispose();
  });

  it('ends the Modern purple wave at its front', async () => {
    installCanvas();
    const cache = sprites();
    await cache.load('modern');
    const world = newWorld();
    world.purpleWaves.push({ origin: { x: 640, y: 360 }, radius: 90, maxRadius: 180 });
    const renderer = new Renderer(byId('arena', HTMLCanvasElement), cache, new Effects(), look);
    renderer.render(world, 1, 0);
    const reach = [...document.querySelectorAll('.modern-effects-layer circle')].map((node) => Number(node.getAttribute('r')) + Number(node.getAttribute('stroke-width')) / 2);
    expect(Math.max(...reach)).toBeLessThanOrEqual(92);
    renderer.dispose();
  });
});

describe('Retro HUD layer', () => {
  it('paints HUD rows while retaining semantic DOM and leaving controls interactive', () => {
    const recording = installCanvas();
    installCss('style-retro.css');
    document.body.dataset['style'] = 'retro';
    const host = byId('game', HTMLElement);
    const layer = new RetroHudLayer(host);
    const semanticHud = byId('hud-score', HTMLOutputElement);
    const control = byId('touch-shield', HTMLButtonElement);
    layer.render({ time: 0, reducedMotion: false });
    const canvas = host.querySelector<HTMLCanvasElement>('.retro-hud-layer');
    if (canvas === null) throw new Error('Retro HUD canvas was not inserted');
    expect(canvas.getAttribute('aria-hidden')).toBe('true');
    expect(canvas.hidden).toBe(false);
    expect(getComputedStyle(canvas).pointerEvents).toBe('none');
    expect(recording.calls).toContain('fillText');
    expect(semanticHud.textContent).toBe('0');
    expect(semanticHud.closest<HTMLElement>('.hud-item')?.hidden).toBe(false);
    expect(control.tagName).toBe('BUTTON');
    expect(control.getAttribute('aria-label')).toBe('Activate shield');
    expect(getComputedStyle(control).pointerEvents).not.toBe('none');
    control.focus();
    expect(document.activeElement).toBe(control);
    layer.render(null);
    expect(canvas.hidden).toBe(true);
    layer.dispose();
    layer.dispose();
    expect(host.querySelector('.retro-hud-layer')).toBeNull();
  });
});

describe('renderer style transitions', () => {
  it('switches rapidly between styles and restores canvas effects outside Modern', async () => {
    const recording = installCanvas();
    const canvas = byId('arena', HTMLCanvasElement);
    const cache = sprites();
    const effects = new Effects();
    const world = newWorld();
    const renderer = new Renderer(canvas, cache, effects, look);
    const hud = document.querySelector<HTMLCanvasElement>('.retro-hud-layer');
    const svg = document.querySelector('.modern-effects-layer svg');

    for (const style of ['modern', 'retro', 'modern', 'futuristic', 'modern'] as const) {
      await cache.load(style);
      effects.ring({ x: 120, y: 180 }, '#fff', 5, 40, 1);
      effects.popup({ x: 140, y: 200 }, '+10');
      renderer.render(world, 1, 0);
      expect(document.querySelectorAll('.modern-effects-layer')).toHaveLength(1);
      expect(document.querySelectorAll('.retro-hud-layer')).toHaveLength(1);
      expect(hud?.hidden).toBe(style !== 'retro');
      if (style === 'modern') {
        expect(svg?.querySelector('text')?.textContent).toBe('+10');
      } else {
        expect(svg?.childElementCount).toBe(0);
      }
    }

    recording.calls.length = 0;
    await cache.load('futuristic');
    renderer.render(world, 1, 0);
    expect(recording.calls).toContain('fillText');

    await cache.load('retro');
    renderer.render(world, 1, 0);
    expect(hud?.hidden).toBe(false);
    expect(svg?.childElementCount).toBe(0);
    renderer.dispose();
    expect(document.querySelector('.retro-hud-layer')).toBeNull();
    expect(document.querySelector('.modern-effects-layer')).toBeNull();
  });

  it('cleans up active wreck and effect DOM and tolerates repeated disposal', async () => {
    installCanvas();
    const canvas = byId('arena', HTMLCanvasElement);
    const cache = sprites();
    await cache.load('modern');
    const raster = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL');
    const effects = new Effects();
    effects.bossDeath('theMachine', { x: 300, y: 240 }, 80);
    effects.ring({ x: 120, y: 180 }, '#fff', 5, 40, 1);
    const renderer = new Renderer(canvas, cache, effects, look);
    const wreck = (): HTMLImageElement | null => document.querySelector<HTMLImageElement>('[data-object^="wreck-theMachine"]');
    await vi.waitFor(() => {
      renderer.render(newWorld(), 1, 0.01);
      expect(wreck()).not.toBeNull();
    });
    expect(wreck()?.src).toMatch(/^data:image\/svg/u);
    expect(wreck()?.style.transform).not.toContain('rotate(0.0000rad)');
    expect(document.querySelector('.modern-effect[data-shape="ring"]')).not.toBeNull();
    renderer.reducedMotion = true;
    renderer.render(newWorld(), 1, 0);
    expect(wreck()?.style.transform).toContain('rotate(0.0000rad)');
    expect(raster).not.toHaveBeenCalled();
    renderer.dispose();
    renderer.dispose();
    expect(document.querySelector('.modern-effects-layer, .modern-object-layer, .modern-under-canvas')).toBeNull();
    expect(document.querySelector('.retro-hud-layer')).toBeNull();
  });

  it('rejects missing or detached arena canvases without adding layers or observers', () => {
    const recording = installCanvas();
    byId('arena', HTMLCanvasElement).remove();
    expect(() => byId('arena', HTMLCanvasElement)).toThrow();
    const detached = document.createElement('canvas');
    expect(() => new Renderer(detached, sprites(), new Effects(), look)).toThrow('Renderer canvas must be inside the game root');
    expect(document.querySelector('.modern-effects-layer')).toBeNull();
    expect(document.querySelector('.retro-hud-layer')).toBeNull();
    expect(recording.calls).not.toContain('ResizeObserver.observe');
  });

  it('replaces world-derived SVG cues when the active world changes', async () => {
    installCanvas();
    const cache = sprites();
    await cache.load('modern');
    const renderer = new Renderer(byId('arena', HTMLCanvasElement), cache, new Effects(), look);
    const priorWorld = newWorld();
    priorWorld.purpleWaves.push({ origin: { x: 200, y: 120 }, radius: 40, maxRadius: 100 });
    renderer.render(priorWorld, 1, 0);
    const svg = document.querySelector('.modern-effects-layer svg');
    expect(svg?.querySelectorAll('circle')).toHaveLength(2);
    renderer.render(newWorld(), 1, 0);
    expect(svg?.querySelectorAll('circle')).toHaveLength(0);
    renderer.dispose();
  });

  it('removes layers and disconnects the observer when the canvas is detached before disposal', () => {
    const recording = installCanvas();
    const canvas = byId('arena', HTMLCanvasElement);
    const renderer = new Renderer(canvas, sprites(), new Effects(), look);
    canvas.remove();
    renderer.dispose();
    expect(document.querySelector('.modern-effects-layer')).toBeNull();
    expect(document.querySelector('.retro-hud-layer')).toBeNull();
    expect(recording.calls).toContain('ResizeObserver.disconnect');
  });
});
