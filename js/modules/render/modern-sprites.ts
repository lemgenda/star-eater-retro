/** Modern's own sprites: the projectile icons and the solid collectables, by logical id. Loaded with the style. */
import { assetId } from './asset-id.ts';

const files = import.meta.glob<string>(
  ['../../../assets/images/styles/modern/projectiles/shot-*.svg', '../../../assets/images/styles/modern/collectables/solid/*.svg'],
  { query: '?url', import: 'default', eager: true },
);

export const MODERN_SPRITES: ReadonlyMap<string, string> = new Map(Object.entries(files).map(([path, url]) => [assetId(path), url]));
