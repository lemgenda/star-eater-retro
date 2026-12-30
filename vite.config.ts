import { resolve } from 'node:path';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { PAGES, SERVICE_WORKER } from './tooling/pages.ts';
import { contentSecurityPolicy } from './tooling/security-policy.ts';
import { siteMeta, siteUrl } from './tooling/site-meta.ts';
import { siteOutput } from './tooling/site-output.ts';
import { webManifest } from './tooling/web-manifest.ts';

const root = import.meta.dirname;

export default defineConfig(({ mode }) => ({
  base: './',
  // Several real pages, no client router: a missing file is a 404, not index.html.
  appType: 'mpa',
  plugins: [contentSecurityPolicy(mode, root), ...siteMeta(siteUrl(loadEnv(mode, root, 'VITE_')['VITE_SITE_URL'])), webManifest()],
  optimizeDeps: {
    entries: ['*.html', 'src/docs/*.html', 'sandbox/*.html'],
  },
  server: {
    watch: {
      ignored: ['**/.claude/worktrees/**'],
    },
  },
  worker: {
    format: 'es',
    rolldownOptions: { output: { entryFileNames: 'js/modules/[name]-[hash].js' } },
  },
  build: {
    target: 'es2024',
    assetsInlineLimit: 0,
    rolldownOptions: {
      input: Object.fromEntries(Object.entries({ ...PAGES, ...SERVICE_WORKER }).map(([name, page]) => [name, resolve(root, page)])),
      output: siteOutput,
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
      include: ['js/**/*.ts', 'shared/**/*.ts', 'shared/**/*.js', 'server/leaderboard/src/**/*.ts'],
      thresholds: { lines: 80 },
    },
  },
}));
