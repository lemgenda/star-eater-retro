/** How the built files are named and sorted into folders, for the game and for the staff tools. */
const assetDir = (name: string): string => {
  if (name.endsWith('.css')) return 'css';
  if (/\.(?:woff2|ttf|otf)$/.test(name)) return 'assets/fonts';
  if (/\.(?:opus|m4a|mp3)$/.test(name)) return 'assets/audio/design';
  if (/^(?:hud-|icon-|apple-touch)/.test(name)) {
    return 'assets/images/branding';
  }
  return 'assets/images/design';
};

export const siteOutput = {
  entryFileNames: 'js/[name]-[hash].js',
  chunkFileNames: 'js/modules/[name]-[hash].js',
  assetFileNames: ({ names }: { readonly names: readonly string[] }): string => `${assetDir(names[0] ?? '')}/[name]-[hash][extname]`,
  // As their own files these stay in the browser's cache when a new version of
  // the game leaves them as they are: zod, which hardly ever changes, and the
  // recipes of music and effects, which the start screen does without.
  codeSplitting: {
    groups: [
      { name: 'zod', test: /node_modules[\\/]zod[\\/]/ },
      { name: 'sound-recipes', test: /[\\/]data[\\/](?:music|sounds)\.json$/ },
    ],
  },
};
