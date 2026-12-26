import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const DIR = join(ROOT, 'assets/images/styles/futuristic/hud/icon-buttons');
const URL_BASE = '../../assets/images/styles/futuristic/hud/icon-buttons';
const css = readFileSync(join(ROOT, 'css/components/icon-buttons-futuristic.css'), 'utf8');
const entry = readFileSync(join(ROOT, 'css/components/style-futuristic.css'), 'utf8');
/** Buttons of the windows. */
const names = ['close', 'continue', 'finish-game', 'game-settings', 'hangar', 'log-in', 'log-out', 'register', 'replay', 'reset', 'resume', 'save-game', 'survival'];
/** The start screen paints its own (cockpit-futuristic-buttons.css); these pictures wait for the owner's word. */
const replaced = ['admin-settings', 'campaign', 'game-manual', 'game-specs', 'game-tips', 'high-scores', 'hotseat-coop', 'load-game', 'network-coop', 'profile', 'skynet', 'skynet-home-team', 'skynet-team'];

describe('Futuristic HUD action buttons', () => {
  it('loads the icon-button stylesheet', () => {
    expect(entry).toContain('@import url("icon-buttons-futuristic.css");');
  });
  it('ships exactly one normal and one hover WebP per button, in kebab case', () => {
    expect(readdirSync(DIR).sort()).toEqual([...names, ...replaced].flatMap((name) => [`${name}.webp`, `${name}-hover.webp`]).sort());
  });
  it('maps every normal and hover WebP asset, and every URL resolves', () => {
    for (const name of names) {
      expect(css).toContain(`[data-icon="${name}"]::before {\n    background-image: url("${URL_BASE}/${name}.webp");`);
      expect(css).toContain(`[data-icon="${name}"]:is(:hover, :focus-visible):not(:disabled)::before {\n    background-image: url("${URL_BASE}/${name}-hover.webp");`);
    }
    const urls = [...css.matchAll(/url\("([^"]+)"\)/gu)].map((match) => match[1] ?? '');
    expect(urls).toHaveLength(names.length * 2);
    for (const url of urls) expect(existsSync(join(ROOT, 'css/components', url)), url).toBe(true);
  });
  it('dims a disabled button', () => {
    expect(readFileSync(join(ROOT, 'css/components/icon-buttons.css'), 'utf8')).toContain('[data-icon]:disabled {\n  opacity: 0.5;');
  });
});
