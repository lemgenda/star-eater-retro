import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const ICON_DIR = join(ROOT, 'assets/images/styles/modern/hud/icon-buttons');
const css = readFileSync(join(ICON_DIR, 'tactical-icons.css'), 'utf8');
const scss = readFileSync(join(ICON_DIR, 'tactical-icons.scss'), 'utf8');
const modernEntry = readFileSync(join(ROOT, 'css/components/style-modern.css'), 'utf8');

describe('Modern style asset paths', () => {
  it('loads the renamed ships stylesheet and vector action-icon stylesheet', () => {
    expect(modernEntry).toContain('../../assets/images/styles/modern/ships/player-enemies.css');
    expect(modernEntry).toContain('../../assets/images/styles/modern/hud/icon-buttons/tactical-icons.css');
    expect(existsSync(join(ROOT, 'assets/images/styles/modern/ships/player-enemies.css'))).toBe(true);
    expect(existsSync(join(ROOT, 'assets/images/styles/modern/hud/icon-buttons/tactical-icons.css'))).toBe(true);
  });

  it('maps every Modern action SVG exactly once and every CSS URL resolves locally', () => {
    const icons = readdirSync(ICON_DIR).filter((name) => name.endsWith('.svg')).sort();
    expect(icons).toHaveLength(15);
    const urls = [...css.matchAll(/url\("([^"]+)"\)/gu)].map((match) => decodeURIComponent(match[1] ?? ''));
    expect(urls).toHaveLength(30);
    for (const icon of icons) {
      expect(urls.filter((url) => url === `./${icon}`)).toHaveLength(2);
      expect(scss).toContain(`"${icon}"`);
      expect(existsSync(join(ICON_DIR, icon))).toBe(true);
    }
    for (const url of urls) expect(existsSync(join(ICON_DIR, url))).toBe(true);
  });

  it('keeps Modern action icons vector-only instead of referencing Futuristic WebP buttons', () => {
    const cssWithoutComments = css.replace(/\/\*[\s\S]*?\*\//gu, '');
    expect(cssWithoutComments).not.toContain('.tactical-btn');
    expect(cssWithoutComments).not.toContain('.webp');
    expect(scss).toContain('@each $name, $file in $modern-hud-icons');
  });
});
