import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const DIR = join(ROOT, 'assets/images/styles/futuristic/hud/icon-buttons');
const css = readFileSync(join(DIR, 'icon-buttons.css'), 'utf8');
const entry = readFileSync(join(ROOT, 'css/components/style-futuristic.css'), 'utf8');
const names = ['ADMIN SETTINGS', 'CLOSE', 'FINISH GAME', 'GAME MANUAL', 'GAME SETTINGS', 'GAME SPECS', 'GAME TIPS', 'HANGAR', 'LOG IN', 'LOG OUT', 'PROFILE', 'REGISTER', 'REPLY', 'RESET', 'SANDBOX'];

describe('Futuristic HUD action buttons', () => {
  it('loads the prepared icon-button stylesheet', () => {
    expect(entry).toContain('../../assets/images/styles/futuristic/hud/icon-buttons/icon-buttons.css');
  });
  it('maps every normal and hover WebP asset, including Sandbox', () => {
    for (const name of names) {
      const encoded = name.replaceAll(' ', '%20');
      expect(css).toContain(`url("./${encoded}.webp")`);
      expect(css).toContain(`url("./${encoded}%20HOVER.webp")`);
      expect(existsSync(join(DIR, `${name}.webp`))).toBe(true);
      expect(existsSync(join(DIR, `${name} HOVER.webp`))).toBe(true);
    }
    expect(names).toContain('SANDBOX');
  });
  it('provides keyboard focus and disabled-state treatment', () => {
    expect(css).toContain(':focus-visible');
    expect(css).toContain('[aria-disabled="true"]');
  });
});
