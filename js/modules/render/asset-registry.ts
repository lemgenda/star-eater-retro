/**
 * Art per presentation style, keyed by logical asset id (spec 20.1).
 *
 * Today's sprites (`assets/images/design/*.svg`) are the vector base art
 * every style can fall back to. Retro and Futuristic register their own
 * approved sprite files lazily. Modern deliberately registers no prepared
 * raster sprite pack: game objects use the SVG base art while the remaining
 * ship/effect presentation follows the approved SVG/CSS contract. Missing
 * style assets fall back per logical ID, so a style never shows a hole.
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

const byId = <T>(entries: Record<string, T>): Map<string, T> =>
  new Map(Object.entries(entries).map(([path, value]) => [assetId(path), value]));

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
const futuristicFiles = import.meta.glob<string>(
  '../../../assets/images/styles/futuristic/*.{svg,png,webp}',
  { query: '?url', import: 'default' },
);
const futuristicShipFiles = import.meta.glob<string>(
  '../../../assets/images/styles/futuristic/ships/{bosses,enemies}/*/*.webp',
  { query: '?url', import: 'default' },
);
const futuristicCollectableFiles = import.meta.glob<string>(
  '../../../assets/images/styles/futuristic/collectables/*.webp',
  { query: '?url', import: 'default' },
);

/** Derive stable gameplay IDs from nested ship filenames; fail on unknown patterns. */
function futuristicLogicalSprites(files: Record<string, AssetLoader>): Record<string, AssetLoader> {
  const entries: [string, AssetLoader][] = [];
  for (const [path, load] of Object.entries(files)) {
    const boss = /\/ships\/bosses\/([^/]+)\/([^/]+)\.webp$/u.exec(path);
    if (boss !== null && boss[1] === boss[2]) {
      entries.push([`boss-${boss[1]}.webp`, load]);
      continue;
    }
    const enemy = /\/ships\/enemies\/([^/]+)\/(blue|pink|silver|teal)-(.+)\.webp$/u.exec(path);
    if (enemy !== null && enemy[1] === enemy[3]) {
      entries.push([`enemy-${enemy[1]}-${enemy[2]}.webp`, load]);
      continue;
    }
    throw new Error(`Unmapped Futuristic gameplay sprite path: ${path}`);
  }
  return Object.fromEntries(entries);
}

const FUTURISTIC_LOGICAL_SPRITES = futuristicLogicalSprites(futuristicShipFiles);

const FUTURISTIC_COLLECTABLES = [
  'alien_laser', 'ammo_storage', 'armour_plate', 'azure_bomb', 'battery_bank', 'battery_pack',
  'blue_star', 'bullet', 'bullet_pack', 'engine_parts', 'gold_star', 'green_star', 'hull_plate',
  'load_token', 'purple_star', 'red_rocket', 'save_token', 'shield_generator', 'shield_upgrade',
  'star_blaster', 'star_energy', 'structural_element', 'welding_set',
] as const;

/** The two seasonal-only collectables remain excluded until their event rules are approved. */
const futuristicCollectableSprites: Record<string, AssetLoader> = Object.fromEntries(
  FUTURISTIC_COLLECTABLES.map((name) => {
    const source = `../../../assets/images/styles/futuristic/collectables/${name}.webp`;
    const loader = futuristicCollectableFiles[source];
    if (loader === undefined) throw new Error(`Missing Futuristic collectable asset: ${source}`);
    const logical = `../../../assets/images/styles/futuristic/collectable-${name.replaceAll('_', '-')}.webp`;
    return [logical, loader];
  }),
);

export const assetRegistry = new AssetRegistry(
  import.meta.glob<string>('../../../assets/images/design/*.svg', { query: '?url', import: 'default', eager: true }),
  {
    // Modern intentionally uses vector base art; do not re-enable the legacy WebP pack.
    // Modern intentionally uses vector base art; do not re-enable the legacy WebP pack.
    modern: {},
    retro: import.meta.glob<string>('../../../assets/images/styles/retro/*.{svg,png}', { query: '?url', import: 'default' }),
    futuristic: { ...futuristicFiles, ...FUTURISTIC_LOGICAL_SPRITES, ...futuristicCollectableSprites },
  },
);
