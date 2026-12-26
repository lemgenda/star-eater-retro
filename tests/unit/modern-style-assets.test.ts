import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const MODERN = 'assets/images/styles/modern';
const css = readFileSync(join(ROOT, 'css/components/icons-modern.css'), 'utf8');
const modernEntry = readFileSync(join(ROOT, 'css/components/style-modern.css'), 'utf8');
const urls = [...css.matchAll(/url\("([^"]+)"\)/gu)].map((match) => match[1] ?? '');

describe('Modern style asset paths', () => {
  it('loads the vector icon stylesheet', () => {
    expect(modernEntry).toContain('@import url("icons-modern.css");');
  });

  it('maps the icon of every button on the console exactly once', () => {
    const folder = 'hud/icon-buttons';
    const icons = readdirSync(join(ROOT, MODERN, folder)).filter((name) => name.endsWith('.svg'));
    // The cross closes the windows and is no button of the console.
    expect(icons).toContain('close.svg');
    const used = icons.filter((icon) => icon !== 'close.svg');
    expect(used).toHaveLength(20);
    for (const icon of used) {
      const url = `../../${MODERN}/${folder}/${icon}`;
      expect(urls.filter((entry) => entry === url), icon).toHaveLength(1);
      expect(css).toContain(`  [data-icon="${icon.slice(0, -4)}"]::before {\n    mask-image: url("${url}");`);
    }
  });

  it('resolves every icon URL and stays vector-only', () => {
    expect(urls).toHaveLength(20);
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
