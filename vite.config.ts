import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

const assetDir = (name: string): string => {
  if (name.endsWith('.css')) return 'css';
  if (/\.(?:woff2|ttf|otf)$/.test(name)) return 'assets/fonts';
  if (/\.(?:opus|m4a|mp3)$/.test(name)) return 'assets/audio/design';
  if (/^(?:hud-|favicon|icon-|apple-touch)/.test(name)) {
    return 'assets/images/branding';
  }
  return 'assets/images/design';
};

const root = import.meta.dirname;

/**
 * Fills the CSP connect-src placeholder with the leaderboard origin at build
 * time. The dev server injects styles from JavaScript, so its pages are
 * served without the CSP meta (production builds always carry it).
 */
function contentSecurityPolicy(mode: string): Plugin {
  const url = loadEnv(mode, root, 'VITE_')['VITE_LEADERBOARD_URL'] ?? '';
  const origin = url === '' ? '' : new URL(url).origin;
  return {
    name: 'star-eater-csp',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (ctx.server !== undefined) {
          return html.replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
        }
        return html.replace(' __CONNECT_SRC__', origin === '' ? '' : ` ${origin}`);
      },
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [contentSecurityPolicy(mode)],
  worker: {
    format: 'es',
    rolldownOptions: { output: { entryFileNames: 'js/modules/[name]-[hash].js' } },
  },
  build: {
    target: 'es2024',
    assetsInlineLimit: 0,
    rolldownOptions: {
      input: {
        main: resolve(root, 'index.html'),
        manual: resolve(root, 'manual.html'),
        spec: resolve(root, 'src/docs/game-spec.html'),
        manualHr: resolve(root, 'manual-hr.html'),
        specHr: resolve(root, 'src/docs/game-spec-hr.html'),
        legal: resolve(root, 'legal.html'),
        legalHr: resolve(root, 'legal-hr.html'),
      },
      output: {
        entryFileNames: 'js/[name]-[hash].js',
        chunkFileNames: 'js/modules/[name]-[hash].js',
        assetFileNames: ({ names }) =>
          `${assetDir(names[0] ?? '')}/[name]-[hash][extname]`,
      },
    },
  },
  test: {
    environment: 'node',
    setupFiles: ['tests/setup.ts'],
    include: [
      'tests/**/*.test.ts',
      'server/leaderboard/test/**/*.test.ts',
    ],
    coverage: {
      provider: 'v8',
      include: ['js/**/*.ts', 'shared/**/*.ts', 'server/leaderboard/src/**/*.ts'],
      thresholds: { lines: 80 },
    },
  },
}));
