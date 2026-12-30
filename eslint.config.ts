import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

// Every folder the simulation step runs: deterministic, DOM-free code.
const simulationModules = [
  'js/modules/core/**',
  'js/modules/config/**',
  'js/modules/world/**',
  'js/modules/player/**',
  'js/modules/enemies/**',
  'js/modules/combat/**',
  'js/modules/collectables/**',
  'js/modules/powerups/**',
  'js/modules/bosses/**',
  'js/modules/progression/**',
  'js/modules/simulation/**',
  'js/modules/endless/**',
  'js/modules/weapons/**',
  'js/modules/wingmen/**',
  'js/modules/lemnet/**',
  'js/modules/mastery/**',
  'js/modules/santa/**',
  'js/modules/recording/**',
];

export default defineConfig(
  {
    ignores: [
      '.claude/worktrees/**',
      'dist/**',
      'coverage/**',
      'node_modules/**',
      'server/leaderboard/.wrangler/**',
    ],
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'no-console': 'error',
      '@typescript-eslint/explicit-module-boundary-types': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      // `void promise` would hide a rejection: background work goes through
      // `detach` (js/modules/core/detach.ts), which logs it.
      '@typescript-eslint/no-floating-promises': ['error', { ignoreVoid: false }],
      '@typescript-eslint/restrict-template-expressions': [
        'error',
        { allowNumber: true },
      ],
    },
  },
  {
    // Policy: the structured logger owns the only console sink.
    files: ['js/modules/core/logger.ts', 'server/leaderboard/src/services/log.ts'],
    rules: { 'no-console': 'off' },
  },
  {
    files: simulationModules,
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'document', message: 'Simulation modules must not use the DOM.' },
        { name: 'window', message: 'Simulation modules must not use the DOM.' },
        { name: 'localStorage', message: 'Use the storage port.' },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use the seeded Rng.' },
        { object: 'Date', property: 'now', message: 'Use world time.' },
      ],
    },
  },
  {
    // The headless bridge is plain Node.js JavaScript, not part of the TypeScript
    // project. Keep core ESLint checks, but don't apply type-aware rules that
    // cannot infer its runtime-created simulation objects from this .mjs file.
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      globals: { process: 'readonly' },
    },
    rules: {
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/restrict-plus-operands': 'off',
    },
  },
  {
    files: ['shared/ship-flight-physics.js'],
    rules: {
      // The public JSDoc signature and paired .d.ts provide this JavaScript module's boundary types.
      '@typescript-eslint/explicit-module-boundary-types': 'off',
    },
  },
);
