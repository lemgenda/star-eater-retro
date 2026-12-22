import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const DIR = join(ROOT, 'assets/images/styles/futuristic/hud/icon-buttons');
const URL_BASE = '../../assets/images/styles/futuristic/hud/icon-buttons';
const css = readFileSync(join(ROOT, 'css/components/icon-buttons-futuristic.css'), 'utf8');
const entry = readFileSync(join(ROOT, 'css/components/style-futuristic.css'), 'utf8');
const names = ['admin-settings', 'campaign', 'close', 'finish-game', 'game-manual', 'game-settings', 'game-specs', 'game-tips', 'hangar', 'hotseat-coop', 'log-in', 'log-out', 'network-coop', 'profile', 'register', 'replay', 'reset', 'sandbox', 'skynet', 'skynet-home-team', 'skynet-team', 'survival'];

describe('Futuristic HUD action buttons', () => {
  it('loads the icon-button stylesheet', () => {
    expect(entry).toContain('@import url("icon-buttons-futuristic.css");');
  });
  it('ships exactly one normal and one hover WebP per button, in kebab case', () => {
    expect(readdirSync(DIR).sort()).toEqual(names.flatMap((name) => [`${name}.webp`, `${name}-hover.webp`]).sort());
  });
  it('maps every normal and hover WebP asset, and every URL resolves', () => {
    for (const name of names) {
      expect(css).toContain(`.futuristic-icon-${name} {\n  background-image: url("${URL_BASE}/${name}.webp");`);
      expect(css).toContain(`.futuristic-icon-${name}:focus-visible {\n  background-image: url("${URL_BASE}/${name}-hover.webp");`);
    }
    const urls = [...css.matchAll(/url\("([^"]+)"\)/gu)].map((match) => match[1] ?? '');
    expect(urls).toHaveLength(names.length * 2);
    for (const url of urls) expect(existsSync(join(ROOT, 'css/components', url)), url).toBe(true);
  });
  it('provides keyboard focus and disabled-state treatment', () => {
    expect(css).toContain(':focus-visible');
    expect(css).toContain('[aria-disabled="true"]');
  });
});
