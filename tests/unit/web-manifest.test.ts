/** The web app manifest names the game, opens it without browser bars and stays inside its folder. */
import { expect, it } from 'vitest';
import { manifestJson } from '../../tooling/web-manifest.ts';

it('opens the game full screen from any folder', () => {
  const manifest = JSON.parse(manifestJson('assets/images/branding/icon-512-abc.webp', 'assets/images/branding/maskable-512-def.webp')) as Record<string, unknown>;
  expect(manifest).toMatchObject({ name: 'Star Eater Retro', display: 'fullscreen', orientation: 'landscape', start_url: './', scope: './' });
  expect(manifest['icons']).toEqual([
    { src: 'assets/images/branding/icon-512-abc.webp', sizes: '512x512', type: 'image/webp', purpose: 'any' },
    { src: 'assets/images/branding/maskable-512-def.webp', sizes: '512x512', type: 'image/webp', purpose: 'maskable' },
  ]);
});
