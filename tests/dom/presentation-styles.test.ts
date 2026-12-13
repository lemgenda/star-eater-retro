/**
 * @vitest-environment jsdom
 *
 * The presentation-style layer (prompt pack Stage 2): the asset registry
 * falls back to today's art per asset, every style renders the same
 * world with the same draw calls, and the style can never reach a
 * hitbox: render code only reads the world, and gameplay code never
 * imports render code.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_VISUAL_STYLE, VISUAL_STYLE_IDS, type VisualStyle } from '../../shared/visual-styles.ts';
import { applyVisualStyle } from '../../js/modules/app/visual-style.ts';
import { assetIds, overlay, styleAssets, type AssetUrls } from '../../js/modules/render/asset-registry.ts';
import { Effects } from '../../js/modules/render/effects.ts';
import { Renderer } from '../../js/modules/render/renderer.ts';
import { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { botInput } from '../helpers/bot.ts';
import { installCanvas, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { newWorld, run } from '../helpers/world.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const MODULES = join(ROOT, 'js', 'modules');

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function sourcesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sourcesUnder(full);
    return name.endsWith('.ts') ? [full] : [];
  });
}

/** Every import statement of a file, whole (it may span lines). */
const importsOf = (file: string): string[] => readFileSync(file, 'utf8').match(/^import[^;]*;/gmu) ?? [];

describe('asset registry', () => {
  it('lists today\'s sprites as the base every style draws from', () => {
    expect(assetIds()).toContain('player-avatar');
    expect(assetIds()).toContain('projectile-burst');
  });

  it('falls back to the base art one asset at a time', () => {
    const base: AssetUrls = new Map([
      ['player-avatar', 'base/player.svg'],
      ['enemy-car', 'base/car.svg'],
    ]);
    const merged = overlay(base, new Map([['player-avatar', 'retro/player.png']]));
    expect(merged.get('player-avatar')).toBe('retro/player.png');
    expect(merged.get('enemy-car')).toBe('base/car.svg');
    expect(merged.size).toBe(2);
  });

  it('imports only the active style\'s folder', async () => {
    const loads: string[] = [];
    const folder = (style: VisualStyle) => ({
      [`styles/${style}/player-avatar.png`]: () => {
        loads.push(style);
        return Promise.resolve(`${style}/player-avatar.png`);
      },
    });
    const folders = { retro: folder('retro'), modern: {}, futuristic: folder('futuristic') };
    const retro = await styleAssets('retro', folders);
    expect(loads).toEqual(['retro']);
    expect(retro.get('player-avatar')).toBe('retro/player-avatar.png');
    const modern = await styleAssets('modern', folders);
    expect(loads).toEqual(['retro']);
    expect(modern.get('player-avatar')).toMatch(/player-avatar\.svg$/u);
    expect([...modern.keys()].sort()).toEqual([...retro.keys()].sort());
  });

  it('resolves every style with today\'s art where the style has none', async () => {
    for (const style of VISUAL_STYLE_IDS) {
      const urls = await styleAssets(style);
      expect([...urls.keys()].sort()).toEqual([...assetIds()].sort());
    }
  });
});

describe('style switching', () => {
  it('loads the style\'s sprites, then marks the page', async () => {
    loadIndexHtml();
    const sprites = new SpriteCache(() => Promise.resolve(new Map()));
    expect(sprites.style).toBeNull();
    await applyVisualStyle(DEFAULT_VISUAL_STYLE, { body: document.body, sprites });
    expect(sprites.style).toBe('retro');
    expect(document.body.dataset['style']).toBe('retro');
    await applyVisualStyle('futuristic', { body: document.body, sprites });
    expect(document.body.dataset['style']).toBe('futuristic');
  });

  it('renders the same world with the same draw calls in every style', async () => {
    loadIndexHtml();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const traces: string[][] = [];
    for (const style of VISUAL_STYLE_IDS) {
      const rec = installCanvas();
      const sprites = new SpriteCache(() => Promise.resolve(new Map()));
      await sprites.load(style);
      const fx = new Effects();
      const renderer = new Renderer(byId('arena', HTMLCanvasElement), sprites, fx, () => ({ hull: '#daa520', decal: '#ffffff' }));
      const world = newWorld({ startLevel: 15, seed: 7 });
      fx.connect(world.events, () => world.player.pos);
      for (let i = 0; i < 30; i++) {
        run(world, 0.5, botInput);
        renderer.render(world, 0.5, 1 / 60);
      }
      renderer.dispose();
      traces.push([...rec.calls]);
      vi.restoreAllMocks();
      vi.spyOn(Math, 'random').mockReturnValue(0.5);
    }
    expect(traces[0]?.length).toBeGreaterThan(100);
    for (const trace of traces) expect(trace).toEqual(traces[0]);
  });
});

describe('style boundary', () => {
  const presentation = [...sourcesUnder(join(MODULES, 'render')), join(MODULES, 'app', 'visual-style.ts')];

  it('keeps render code away from the simulation', () => {
    for (const file of presentation) {
      for (const line of importsOf(file)) {
        const where = `${relative(ROOT, file)}: ${line}`;
        expect(line, where).not.toMatch(/\/simulation\//u);
        expect(line, where).not.toMatch(/-system\.ts'/u);
        if (line.includes('/world/')) expect(line, where).toMatch(/^import type /u);
      }
    }
  });

  it('keeps hitboxes renderer-independent: gameplay never imports render or style code', () => {
    const gameplay = ['bosses', 'collectables', 'combat', 'config', 'endless', 'enemies', 'mastery', 'player', 'powerups', 'progression', 'simulation', 'weapons', 'world'];
    for (const folder of gameplay) {
      for (const file of sourcesUnder(join(MODULES, folder))) {
        for (const line of importsOf(file)) {
          const where = `${relative(ROOT, file)}: ${line}`;
          expect(line, where).not.toMatch(/\/render\//u);
          expect(line, where).not.toMatch(/visual-styles/u);
        }
      }
    }
  });
});
