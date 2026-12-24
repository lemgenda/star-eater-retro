/**
 * The vector art of Modern's objects as text, by logical id, so a picture can
 * be coloured inside its SVG. Its own chunk: loaded when Modern is first shown.
 */
import { assetId } from './asset-id.ts';

const byId = (files: Record<string, string>): [string, string][] => Object.entries(files).map(([path, svg]) => [assetId(path), svg]);

/** The solid collectables replace the base art of the same id. */
const ART: ReadonlyMap<string, string> = new Map([
  ...byId(import.meta.glob<string>('../../../assets/images/design/{enemy,boss,collectable,projectile}-*.svg', { query: '?raw', import: 'default', eager: true })),
  ...byId(import.meta.glob<string>('../../../assets/images/styles/modern/collectables/solid/*.svg', { query: '?raw', import: 'default', eager: true })),
  ...byId(import.meta.glob<string>('../../../assets/images/styles/modern/{projectiles,ships/vfx}/*.svg', { query: '?raw', import: 'default', eager: true })),
  // An eye of the Cosmic Horror, as the canvas styles draw it.
  ['boss-eye', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="#fff"/><circle cx="16" cy="16" r="7" fill="#c77dff"/></svg>'],
]);

/** Every fill but `none` and the dark rim of the tokens takes the colour of the object. */
const BODY_FILL = /fill="(?!none|#10131f)[^"]*"/gu;

/** One-colour art without any fill would be black: it takes the colour from its root. */
const coloured = (svg: string, color: string): string =>
  svg.includes('fill="') ? svg.replace(BODY_FILL, `fill="${color}"`) : svg.replace('<svg ', `<svg fill="${color}" `);

const urls = new Map<string, string>();

/** URL of the picture `id` in `color`, or in its own colours; null for an id without vector art. */
export function objectPicture(id: string, color: string | null): string | null {
  const key = `${id}|${color ?? ''}`;
  const hit = urls.get(key);
  if (hit !== undefined) return hit;
  const svg = ART.get(id);
  if (svg === undefined) return null;
  const url = `data:image/svg+xml,${encodeURIComponent(color === null ? svg : coloured(svg, color))}`;
  urls.set(key, url);
  return url;
}
