/**
 * Builds the staff tools (the sandbox and its pages) into the finished site.
 * They have a build of their own: in one build the game would share its files
 * with them and load in more and smaller pieces.
 */
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { TOOL_PAGES } from './tooling/pages.ts';
import { contentSecurityPolicy } from './tooling/security-policy.ts';
import { siteOutput } from './tooling/site-output.ts';

const root = import.meta.dirname;

export default defineConfig(({ mode }) => ({
  base: './',
  appType: 'mpa',
  plugins: [contentSecurityPolicy(mode, root)],
  // The game's build has copied it.
  publicDir: false,
  build: {
    target: 'es2024',
    assetsInlineLimit: 0,
    emptyOutDir: false,
    rolldownOptions: {
      input: Object.fromEntries(Object.entries(TOOL_PAGES).map(([name, page]) => [name, resolve(root, page)])),
      output: siteOutput,
    },
  },
}));
