/**
 * Art per presentation style, keyed by logical asset id (spec 20.1).
 *
 * Style assets may live in semantic subfolders. The registry maps physical
 * paths back to the logical ids used by game data. Modern registers SVG
 * sources only; its Canvas2D renderer may rasterize those vectors at runtime,
 * but it must never load prepared PNG/WebP/JPEG gameplay art.
 */
import type { VisualStyleId } from '../../../shared/visual-styles.ts';

/** Loads the URL of one style file on demand. */
export type AssetLoader = () => Promise<string>;

/** Logical id of an asset path: the file name without its extension. */
export function assetId(path: string): string {
  const name = path.slice(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

const ENEMY_COLORS = ['blue', 'pink', 'silver', 'teal'] as const;
const BOSS_IDS = new Set(['biohazard-titan', 'cosmic-horror', 'meteor-commander', 'skull-reaper', 'the-machine']);
const ENEMY_IDS = new Set(['beam-shooter', 'destroyer', 'rammer', 'shooter']);

/** Translate a style asset's folder and filename into game-data sprite ids. */
function logicalIds(path: string): readonly string[] {
  if (path.includes('/hud/') || path.includes('/background/') || path.includes('/vfx/')) return [];
  const name = assetId(path);
  if (path.includes('/collectables/')) return [`collectable-${name.replace(/_/gu, '-')}`];
  if (path.includes('/ships/bosses/')) {
    const boss = /\/ships\/bosses\/([^/]+)\/([^/]+)\.webp$/u.exec(path);
    if (boss !== null && boss[1] === boss[2]) return [`boss-${boss[1]}`];
    return BOSS_IDS.has(name) ? [`boss-${name}`] : [];
  }
  if (path.includes('/ships/enemies/')) {
    const enemy = /\/ships\/enemies\/([^/]+)\/(blue|pink|silver|teal)-(.+)\.webp$/u.exec(path);
    if (enemy !== null && enemy[1] === enemy[3]) return [`enemy-${enemy[1]}-${enemy[2]}`];
    const match = /^(blue|pink|silver|teal)-(.+)$/u.exec(name);
    return match === null ? [] : [`enemy-${match[2]}-${match[1]}`];
  }
  if (path.includes('/player-enemies/')) {
    if (BOSS_IDS.has(name)) return [`boss-${name}`];
    if (ENEMY_IDS.has(name)) return ENEMY_COLORS.map((color) => `enemy-${name}-${color}`);
    if (name === 'player-ship') return ['player-avatar'];
    return [];
  }
  // Futuristic chassis, weapon components and VFX have dedicated presenters.
  if (path.includes('/ships/player/') || path.includes('/ships/xmas/')) return [];
  return [name];
}

const byId = <T>(entries: Record<string, T>, mapPath: (path: string) => readonly string[] = (path) => [assetId(path)]): Map<string, T> => {
  const result = new Map<string, T>();
  for (const [path, value] of Object.entries(entries)) {
    for (const id of mapPath(path)) result.set(id, value);
  }
  return result;
};

export class AssetRegistry {
  readonly #base: ReadonlyMap<string, string>;
  readonly #styles: ReadonlyMap<VisualStyleId, ReadonlyMap<string, AssetLoader>>;

  constructor(base: Record<string, string>, styles: Partial<Record<VisualStyleId, Record<string, AssetLoader>>>) {
    this.#base = byId(base);
    this.#styles = new Map(Object.entries(styles).map(([style, files]) => [
      style as VisualStyleId,
      byId(files, logicalIds),
    ]));
  }

  ids(): readonly string[] { return [...this.#base.keys()]; }

  ownIds(style: VisualStyleId): readonly string[] {
    return [...(this.#styles.get(style)?.keys() ?? [])];
  }

  async resolve(style: VisualStyleId): Promise<Map<string, string>> {
    const urls = new Map(this.#base);
    const own = this.#styles.get(style);
    if (own === undefined) return urls;
    const loaded = await Promise.all([...own].map(async ([id, load]) => [id, await load()] as const));
    for (const [id, url] of loaded) urls.set(id, url);
    return urls;
  }
}

/** The game's registry: base art eagerly, each style's own art lazily. */
export const assetRegistry = new AssetRegistry(
  import.meta.glob<string>('../../../assets/images/design/*.svg', { query: '?url', import: 'default', eager: true }),
  {
    // Modern's own sources are vectors only. No prepared raster sprite packs.
    modern: import.meta.glob<string>('../../../assets/images/styles/modern/**/*.svg', {
      query: '?url',
      import: 'default',
    }),
    retro: import.meta.glob<string>('../../../assets/images/styles/retro/*.{svg,png}', {
      query: '?url',
      import: 'default',
    }),
    futuristic: import.meta.glob<string>('../../../assets/images/styles/futuristic/**/*.{svg,png,webp}', {
      query: '?url',
      import: 'default',
    }),
  },
);
