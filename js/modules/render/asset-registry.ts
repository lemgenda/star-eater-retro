/**
 * Sprite URLs keyed by presentation style and logical asset id (the file
 * name without its extension). Today's single-colour SVGs are the Modern
 * style's art and the base every style falls back to, one asset at a
 * time, until that style ships its own file (owner decision D-01). A
 * style's own folder is imported lazily, so only the active style's
 * files are fetched.
 */
import type { VisualStyle } from '../../../shared/visual-styles.ts';

export type AssetUrls = ReadonlyMap<string, string>;
type LazyUrls = Record<string, () => Promise<string>>;

const BASE: AssetUrls = byAssetId(
  import.meta.glob<string>('../../../assets/images/design/*.svg', { query: '?url', import: 'default', eager: true }),
);

/**
 * Each style's own folder. Modern is today's art, so it has none; a
 * folder that does not exist yet globs to no files. Vite reads glob
 * options literally, so they are spelled out in every call.
 */
const STYLE_FOLDERS = {
  retro: import.meta.glob<string>('../../../assets/images/styles/retro/*.{svg,png,webp}', { query: '?url', import: 'default' }),
  modern: {},
  futuristic: import.meta.glob<string>('../../../assets/images/styles/futuristic/*.{svg,png,webp}', { query: '?url', import: 'default' }),
} satisfies Record<VisualStyle, LazyUrls>;

function assetId(path: string): string {
  const file = path.slice(path.lastIndexOf('/') + 1);
  const dot = file.lastIndexOf('.');
  return dot < 0 ? file : file.slice(0, dot);
}

function byAssetId(urls: Readonly<Record<string, string>>): AssetUrls {
  return new Map(Object.entries(urls).map(([path, url]) => [assetId(path), url]));
}

/** Every logical asset id a style can draw: the base set. */
export const assetIds = (): readonly string[] => [...BASE.keys()];

/** The base URLs overlaid with a style's own files, asset by asset. */
export function overlay(base: AssetUrls, own: AssetUrls): AssetUrls {
  return new Map([...base, ...own]);
}

/** Resolves the URLs of one style, importing only that style's folder. */
export async function styleAssets(style: VisualStyle, folders: Readonly<Record<VisualStyle, LazyUrls>> = STYLE_FOLDERS): Promise<AssetUrls> {
  const own = await Promise.all(Object.entries(folders[style]).map(async ([path, load]) => [path, await load()] as const));
  return overlay(BASE, byAssetId(Object.fromEntries(own)));
}
