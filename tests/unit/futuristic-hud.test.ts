/**
 * The Futuristic HUD (css/components/hud-futuristic.css) is built from the
 * prepared images: every URL resolves, every control surface has one, and the
 * solid interiors keep text readable whatever the frame art looks like.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '..', '..');
const css = readFileSync(join(ROOT, 'css/components/hud-futuristic.css'), 'utf8');
const base = readFileSync(join(ROOT, 'css/above-the-fold.css'), 'utf8');
const urls = [...css.matchAll(/url\("([^"]+)"\)/gu)].map((match) => match[1] ?? '');

function luminance(hex: string): number {
  const channel = (i: number): number => {
    const c = Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}
const contrast = (a: string, b: string): number => {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const token = (source: string, name: string): string => new RegExp(`--${name}: (#[0-9a-f]{6});`, 'u').exec(source)?.[1] ?? '';

describe('Futuristic prepared-image HUD', () => {
  it('is loaded by the style and every image it names exists', () => {
    expect(readFileSync(join(ROOT, 'css/components/style-futuristic.css'), 'utf8')).toContain('@import url("hud-futuristic.css");');
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) expect(existsSync(join(ROOT, 'css/components', url)), url).toBe(true);
  });

  it('covers panels, meters, counters, buttons, dialogs and form controls', () => {
    const names = new Set(urls.map((url) => url.slice(url.lastIndexOf('/') + 1, -'.webp'.length)));
    for (const name of [
      'current-score', 'level', 'lives', 'lives-pip-2', 'gold-stars', 'gold-stars-pip-2', 'ammo-storage',
      'shield-hp', 'shield-hp-fill', 'hull-hp', 'hull-hp-fill', 'laser-energy', 'laser-energy-fill',
      'radar-on', 'radar-off', 'tactical-slot-standard', 'important-normal', 'critical-normal',
      'textbox', 'dropdown', 'slider', 'selectbox-on', 'selectbox-off', 'checkbox-on', 'checkbox-off',
    ]) expect(names, name).toContain(name);
  });

  it('leaves out art with a painted close button and the ragged hover buttons', () => {
    for (const url of urls) expect(url).not.toMatch(/main-modal-window|-popup|-hover/u);
  });

  it('keeps text at 4.5:1 or more on every solid interior', () => {
    const interiors = [...css.matchAll(/background: (#[0-9a-f]{6}) padding-box/gu)].map((match) => match[1] ?? '');
    const panels = ['hud-ink', 'hud-gold-ink', 'hud-alert-ink'].map((name) => token(css, name));
    expect(interiors).toHaveLength(2);
    for (const interior of [...interiors, ...panels]) expect(contrast(token(base, 'text'), interior), interior).toBeGreaterThanOrEqual(4.5);
    // Status text on a panel uses the muted colour.
    for (const panel of panels) expect(contrast(token(base, 'muted'), panel), panel).toBeGreaterThanOrEqual(4.5);
  });
});
