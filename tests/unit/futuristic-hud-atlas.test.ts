import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const read = (...path: string[]): string => readFileSync(join(ROOT, ...path), 'utf8');

describe('Futuristic HUD atlas presentation', () => {
  const renderer = read('js', 'modules', 'ui', 'futuristic-hud-atlas.ts');
  const html = read('index.html');
  const css = read('css', 'components', 'style-futuristic.css');
  const main = read('js', 'main.ts');

  it('keeps live HUD values and controls in semantic DOM elements', () => {
    for (const id of ['hud-score', 'hud-level', 'hud-lives-item', 'hud-stars-item', 'hud-shield-item', 'hud-hull-item', 'hud-energy-item', 'hud-ammo-item', 'hud-combo-item', 'hud-miniboss-item']) {
      expect(html, id).toContain(`id="${id}"`);
    }
    expect(html).toContain('id="btn-pause"');
    expect(html).toContain('id="btn-mute"');
    expect(renderer).toContain("closest<HTMLElement>('.hud-item')");
    expect(renderer).toContain("getAttribute('aria-pressed') === 'true'");
  });

  it('uses the unlabeled production atlas and dedicated decorative canvases', () => {
    expect(renderer).toContain('hud-elements-game-empty.png');
    expect(renderer).not.toContain('hud-elements-game-labeled.png');
    expect(renderer).toContain('futuristic-hud-atlas');
    expect(renderer).toContain('futuristic-topbar-atlas');
    expect(renderer).toContain('hud-dialogs.png');
    expect(renderer).toContain('hud-elements-game-fillings.png');
    expect(renderer).toContain('const POOL_FILLS = {');
    expect(renderer).toContain("'hud-shield-meter': { x: 62, y: 68, width: 900, height: 52 }");
    expect(renderer).toContain("'hud-hull-meter': { x: 62, y: 232, width: 900, height: 52 }");
    expect(renderer).toContain("'hud-energy-meter': { x: 62, y: 398, width: 900, height: 52 }");
    expect(renderer).toContain('#drawPoolFills(rootBounds)');
    expect(renderer).toContain('(meter.value - minimum) / (maximum - minimum)');
    expect(css).toContain('#hud-shield-meter');
    expect(css).toContain('#hud-hull-meter');
    expect(css).toContain('#hud-energy-meter');
    expect(css).toContain('opacity: 0;');
    expect(main).toContain('new FuturisticHudAtlasRenderer(byId(\'game\', HTMLElement))');
    expect(main).toContain('futuristicHudAtlas.setStyle(style)');
    expect(renderer).toContain('Math.min(bounds.width / source.width, bounds.height / source.height)');
    expect(renderer).toContain('x: 48, y: 38, width: 928, height: 442, insetX: 112, insetY: 96');
    expect(renderer).toContain('futuristic-dialog-atlas');
    expect(renderer).toContain('#drawDialogs');
    expect(renderer).toContain('source.width - sourceX * 2');
    expect(renderer).not.toContain('new SpriteCache');
    expect(css).toContain('.futuristic-hud-atlas');
    expect(css).toContain('.futuristic-topbar-atlas');
    expect(css).toContain('.futuristic-dialog-atlas');
  });

  it('maps lives and stars to their dedicated segmented meters', () => {
    expect(renderer).toContain("'hud-lives-item': FUTURISTIC_HUD_ATLAS.lives");
    expect(renderer).toContain("'hud-stars-item': FUTURISTIC_HUD_ATLAS.stars");
    expect(renderer).toContain('lives: { x: 96, y: 700, width: 336, height: 76 }');
    expect(renderer).toContain('stars: { x: 592, y: 700, width: 336, height: 76 }');
    expect(renderer).not.toContain("'hud-lives-item': FUTURISTIC_HUD_ATLAS.level");
    expect(renderer).not.toContain("'hud-stars-item': FUTURISTIC_HUD_ATLAS.goldScore");
    expect(renderer).toContain("'hud-combo-item': FUTURISTIC_HUD_ATLAS.score");
  });

  it('draws dialogs and topbar independently of the game HUD layout', () => {
    const draw = renderer.slice(renderer.indexOf('  #draw(): void {'), renderer.indexOf('  #syncDialogs(): void {'));
    expect(draw.indexOf('this.#syncDialogs()')).toBeLessThan(draw.indexOf('const width = this.#root.clientWidth'));
    expect(draw.indexOf('this.#drawDialogs()')).toBeLessThan(draw.indexOf('const width = this.#root.clientWidth'));
    expect(draw.indexOf('this.#drawTopbar()')).toBeLessThan(draw.indexOf('const width = this.#root.clientWidth'));
  });

  it('reflows live telemetry into non-overlapping responsive grid cells', () => {
    expect(css).toContain('grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr))');
    expect(css).toContain('width: 100%;');
    expect(css).toContain('justify-content: center;');
    expect(css).toContain('max-width: 5rem;');
    expect(css).toContain('min-height: 2.75rem;');
    expect(css).toContain('#hud-lives-item .hud-label');
    expect(css).toContain('#hud-stars-item .hud-label');
    expect(css).toContain('#hud-shield-item .hud-label');
    expect(css).toContain('clip-path: inset(50%);');
  });

  it('keeps atlas canvases non-interactive and behind semantic controls', () => {
    expect(renderer).toContain("setAttribute('aria-hidden', 'true')");
    expect(css).toContain('pointer-events: none');
    expect(css).toContain('z-index: 1');
  });
});
