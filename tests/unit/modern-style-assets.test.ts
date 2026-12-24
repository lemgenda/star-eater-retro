import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const MODERN = 'assets/images/styles/modern';
const css = readFileSync(join(ROOT, 'css/components/icons-modern.css'), 'utf8');
const modernEntry = readFileSync(join(ROOT, 'css/components/style-modern.css'), 'utf8');
const urls = [...css.matchAll(/url\("([^"]+)"\)/gu)].map((match) => match[1] ?? '');

describe('Modern style asset paths', () => {
  it('loads the ships stylesheet and the vector icon stylesheet', () => {
    expect(modernEntry).toContain('../../assets/images/styles/modern/ships/player-enemies.css');
    expect(modernEntry).toContain('@import url("icons-modern.css");');
    expect(existsSync(join(ROOT, MODERN, 'ships/player-enemies.css'))).toBe(true);
  });

  it.each([
    ['hud/icon-buttons', 27, (name: string, url: string) => `  [data-icon="${name}"]::before {\n    mask-image: url("${url}");`],
    ['collectables', 25, (name: string, url: string) => `.collectable-icon-${name} {\n  mask-image: url("${url}");`],
  ] as const)('maps every SVG in %s exactly once', (folder, count, rule) => {
    const icons = readdirSync(join(ROOT, MODERN, folder)).filter((name) => name.endsWith('.svg'));
    expect(icons).toHaveLength(count);
    for (const icon of icons) {
      const url = `../../${MODERN}/${folder}/${icon}`;
      expect(urls.filter((entry) => entry === url), icon).toHaveLength(1);
      expect(css).toContain(rule(icon.slice(0, -4).replaceAll('_', '-'), url));
    }
  });

  it('resolves every icon URL and stays vector-only', () => {
    expect(urls).toHaveLength(52);
    for (const url of urls) {
      expect(url.endsWith('.svg'), url).toBe(true);
      expect(existsSync(join(ROOT, 'css/components', url)), url).toBe(true);
    }
  });

  it('keeps the sizing rule for HUD icons that the style presenter swaps', () => {
    expect(css).toContain('img[data-hud-icon] {');
    expect(css).toContain('body[data-style="modern"] img[data-hud-icon] {');
  });
});
