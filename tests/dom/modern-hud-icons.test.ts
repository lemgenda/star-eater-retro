/**
 * @vitest-environment jsdom
 *
 * Modern owns the HUD icon URLs, Futuristic uses its prepared images where one
 * has the icon's meaning, and everything else uses the shared branding set.
 */
import { describe, expect, it } from 'vitest';
import { setHudIcon, syncHudIcons } from '../../js/modules/ui/modern-hud-icons.ts';

describe('style-aware HUD icons', () => {
  it('switches existing HUD icons between Modern and the shared fallback set', () => {
    const root = document.createElement('div');
    const image = document.createElement('img');
    image.dataset['hudIcon'] = 'hud-controls-pause.svg';
    root.append(image);

    syncHudIcons(root, 'modern');
    expect(image.src).toContain('/assets/images/styles/modern/hud/hud-controls-pause.svg');

    syncHudIcons(root, 'retro');
    expect(image.src).toContain('/assets/images/branding/hud-controls-pause.svg');
  });

  it('updates the sound icon state without losing the active style', () => {
    const image = document.createElement('img');
    setHudIcon(image, 'hud-controls-sound-off.svg', 'modern');
    expect(image.dataset['hudIcon']).toBe('hud-controls-sound-off.svg');
    expect(image.src).toContain('/assets/images/styles/modern/hud/hud-controls-sound-off.svg');
  });

  it('uses the prepared Futuristic images and falls back to the shared icon where there is none', () => {
    const image = document.createElement('img');
    setHudIcon(image, 'hud-controls-sound-off.svg', 'futuristic');
    expect(image.src).toContain('/assets/images/styles/futuristic/hud/hud-elements/sound-off.webp');
    setHudIcon(image, 'hud-top-highscore.svg', 'futuristic');
    expect(image.src).toContain('/assets/images/styles/futuristic/collectables/gold_star.webp');
    setHudIcon(image, 'hud-player-shield.svg', 'futuristic');
    expect(image.src).toContain('/assets/images/styles/futuristic/hud/hud-elements/shield-cooldown.webp');
    setHudIcon(image, 'hud-player-freeze.svg', 'futuristic');
    expect(image.src).toContain('/assets/images/styles/futuristic/collectables/green_star.webp');
    setHudIcon(image, 'hud-player-score.svg', 'futuristic');
    expect(image.src).toContain('/assets/images/branding/hud-player-score.svg');
  });

  it('leaves images without a HUD icon key untouched', () => {
    const root = document.createElement('div');
    const image = document.createElement('img');
    image.src = '/untouched.svg';
    root.append(image);
    syncHudIcons(root, 'modern');
    expect(image.src).toContain('/untouched.svg');
  });

  it('gives the freeze its own icon again when the player leaves Futuristic', () => {
    for (const style of ['modern', 'retro'] as const) {
      const image = document.createElement('img');
      setHudIcon(image, 'hud-player-freeze.svg', 'futuristic');
      expect(image.src).toContain('green_star.webp');
      setHudIcon(image, 'hud-player-freeze.svg', style);
      expect(image.src, style).toContain('branding/hud-player-freeze.svg');
    }
  });
});
