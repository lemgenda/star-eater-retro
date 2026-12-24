/**
 * The web app manifest, so a phone can keep the game on its home screen and
 * open it without the browser's bars. It is written with the build because
 * the icon gets its final name there. Every URL is relative: the site is
 * served from a subfolder.
 */
import type { Plugin } from 'vite';

const FILE = 'manifest.webmanifest';
const ICON = /(?:^|\/)icon-512(?:-[^/]+)?\.webp$/;

export function manifestJson(icon: string): string {
  return `${JSON.stringify(
    {
      name: 'Star Eater Retro',
      short_name: 'Star Eater',
      description: 'A retro arcade space survival game.',
      id: './',
      start_url: './',
      scope: './',
      display: 'fullscreen',
      background_color: '#05060f',
      theme_color: '#05060f',
      categories: ['games'],
      icons: [{ src: icon, sizes: '512x512', type: 'image/webp', purpose: 'any' }],
    },
    null,
    2,
  )}\n`;
}

export function webManifest(): Plugin {
  return {
    name: 'star-eater-web-manifest',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const icon = Object.keys(bundle).find((name) => ICON.test(name));
      if (icon === undefined) throw new Error('The build has no icon-512.webp for the web app manifest');
      this.emitFile({ type: 'asset', fileName: FILE, source: manifestJson(icon) });
      const page = bundle['index.html'];
      if (page?.type !== 'asset' || typeof page.source !== 'string') throw new Error('The build has no index.html');
      page.source = page.source.replace('</title>', `</title>\n    <link rel="manifest" href="${FILE}">`);
    },
  };
}
