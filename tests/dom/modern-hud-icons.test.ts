/**
 * @vitest-environment jsdom
 *
 * Modern owns the HUD icon URLs; other styles use the shared branding set.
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

  it('leaves images without a HUD icon key untouched', () => {
    const root = document.createElement('div');
    const image = document.createElement('img');
    image.src = '/untouched.svg';
    root.append(image);
    syncHudIcons(root, 'modern');
    expect(image.src).toContain('/untouched.svg');
  });
});
