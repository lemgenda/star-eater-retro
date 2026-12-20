/**
 * Art per presentation style, keyed by logical asset id (spec 20.1).
 *
 * Style assets may live in semantic subfolders. The registry maps those
 * physical paths back to the same logical ids used by game data, while
 * keeping sprite-sheet/VFX-only assets out of the sprite cache.
 */
import type { VisualStyleId } from '../../../shared/visual-styles.ts';

/** Loads the URL of one style file on demand. */
export type AssetLoader = () => Promise<string>;

/** Logical id of an asset path: the file name without its extension. */
export function assetId(path: string): string {
  const name = path.slice(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return (dot > 0 ? name.slice(0, dot) : name).replace(/\\.+$/u, '');
}

const ENEMY_COLORS = ['blue', 'pink', 'silver', 'teal'] as const;
const BOSS_IDS = new Set(['biohazard-titan', 'cosmic-horror', 'meteor-commander', 'skull-reaper', 'the-machine']);
const ENEMY_IDS = new Set(['beam-shooter', 'destroyer', 'rammer', 'shooter']);

/** Translate a style asset's folder and filename into game-data sprite ids. */
function logicalIds(path: string): readonly string[] {
  if (path.includes('/hud/') || path.includes('/background/')) return [];
  const name = assetId(path);
  if (path.includes('/collectables/')) {
    return [`collectable-${name.replace(/_/gu, '-')}`];
  }
  if (path.includes('/ships/bosses/') && !path.includes('/vfx/')) {
    return [`boss-${name}`];
  }
  if (path.includes('/ships/enemies/') && !path.includes('/vfx/')) {
    const match = /^(blue|pink|silver|teal)-(.+)$/u.exec(name);
    return match === null ? [] : [`enemy-${match[2]}-${match[1]}`];
  }
  if (path.includes('/player-enemies/')) {
    if (BOSS_IDS.has(name)) return [`boss-${name}`];
    if (ENEMY_IDS.has(name)) return ENEMY_COLORS.map((color) => `enemy-${name}-${color}`);
    if (name === 'player-ship') return ['player-avatar'];
    return [];
  }
  // Futuristic chassis sheets, VFX and background layers have dedicated
  // loaders/presenters and must not be treated as square gameplay sprites.
  if (path.includes('/ships/player/') || path.includes('/ships/xmas/') || path.includes('/ships/vfx/')) return [];
  if (path.includes('/vfx/')) return [];
  return [name];
}

const byId = <T>(entries: Record<string, T>): Map<string, T> => {
  const result = new Map<string, T>();
  for (const [path, value] of Object.entries(entries)) {
    for (const id of logicalIds(path)) result.set(id, value);
  }
  return result;
};

export class AssetRegistry {
  readonly #base: ReadonlyMap<string, string>;
  readonly #styles: ReadonlyMap<VisualStyleId, ReadonlyMap<string, AssetLoader>>;

  /**
   * `base` maps file paths to URLs of the base art; `styles` maps each
   * style to its own files' loaders, keyed by path.
   */
  constructor(base: Record<string, string>, styles: Partial<Record<VisualStyleId, Record<string, AssetLoader>>>) {
    this.#base = byId(base);
    this.#styles = new Map(Object.entries(styles).map(([style, files]) => [style as VisualStyleId, byId(files)]));
  }

  /** Every logical id of the base art. */
  ids(): readonly string[] {
    return [...this.#base.keys()];
  }

  /** The ids `style` draws with its own art; the rest fall back to the base. */
  ownIds(style: VisualStyleId): readonly string[] {
    return [...(this.#styles.get(style)?.keys() ?? [])];
  }

  /** URL of every logical id for `style`: its own file where it has one, else the base art. */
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
    modern: import.meta.glob<string>('../../../assets/images/styles/modern/**/*.{svg,png,webp}', {
      query: '?url',
      import: 'default',
    }),
    retro: import.meta.glob<string>('../../../assets/images/styles/retro/*.{svg,png}', { query: '?url', import: 'default' }),
    futuristic: import.meta.glob<string>('../../../assets/images/styles/futuristic/**/*.{svg,png,webp}', {
      query: '?url',
      import: 'default',
    }),
  },
);
