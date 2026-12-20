/**
 * Art per presentation style, keyed by logical asset id (spec 20.1).
 *
 * Today's sprites (`assets/images/design/*.svg`) are the base art every
 * style falls back to. A style's own art, Modern's included, lives in
 * `assets/images/styles/<style>/` under the same logical id (file name
 * without extension) and is loaded only when that style is active. Any id
 * a style does not draw yet falls back to the base art, one asset at a
 * time, so a style never shows a hole.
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

/** Nested Futuristic boss/enemy sprites map to the logical IDs consumed by gameplay data. */
const futuristicShipFiles = import.meta.glob<string>(
  '../../../assets/images/styles/futuristic/ships/{bosses,enemies}/*/*.webp',
  { query: '?url', import: 'default' },
);

function futuristicLogicalSprites(files: Record<string, AssetLoader>): Record<string, AssetLoader> {
  const entries: [string, AssetLoader][] = [];
  for (const [path, load] of Object.entries(files)) {
    const boss = /\\/ships\\/bosses\\/([^/]+)\\/([^/]+)\\.webp$/u.exec(path);
    if (boss !== null && boss[1] === boss[2]) {
      entries.push([`boss-${boss[1]}.webp`, load]);
      continue;
    }
    const enemy = /\\/ships\\/enemies\\/([^/]+)\\/(blue|pink|silver|teal)-(.+)\\.webp$/u.exec(path);
    if (enemy !== null && enemy[1] === enemy[3]) {
      entries.push([`enemy-${enemy[1]}-${enemy[2]}.webp`, load]);
      continue;
    }
    throw new Error(`Unmapped Futuristic gameplay sprite path: ${path}`);
  }
  return Object.fromEntries(entries);
}

const FUTURISTIC_LOGICAL_SPRITES = futuristicLogicalSprites(futuristicShipFiles);

const futuristicCollectableFiles = import.meta.glob<string>(
  '../../../assets/images/styles/futuristic/collectables/*.webp',
  { query: '?url', import: 'default' },
);

const futuristicCollectableAliases: Record<string, AssetLoader> = Object.fromEntries(
  [
    ['collectable-gold-star', 'gold_star.webp'],
    ['collectable-green-star', 'green_star.webp'],
    ['collectable-blue-star', 'blue_star.webp'],
    ['collectable-purple-star', 'purple_star.webp'],
    ['collectable-red-rocket', 'red_rocket.webp'],
    ['collectable-azure-bomb', 'azure_bomb.webp'],
    ['collectable-star-blaster', 'star_blaster.webp'],
    ['collectable-bullet', 'bullet.webp'],
    ['collectable-ammo-storage', 'ammo_storage.webp'],
    ['collectable-welding-set', 'welding_set.webp'],
    ['collectable-hull-plate', 'hull_plate.webp'],
    ['collectable-shield-upgrade', 'shield_upgrade.webp'],
    ['collectable-bullet-pack', 'bullet_pack.webp'],
    ['collectable-battery-pack', 'battery_pack.webp'],
    ['collectable-battery-bank', 'battery_bank.webp'],
    ['collectable-save-token', 'save_token.webp'],
    ['collectable-load-token', 'load_token.webp'],
    ['collectable-structural-element', 'structural_element.webp'],
    ['collectable-armour-plate', 'armour_plate.webp'],
    ['collectable-shield-generator', 'shield_generator.webp'],
    ['collectable-engine-parts', 'engine_parts.webp'],
    ['collectable-star-energy', 'star_energy.webp'],
    ['collectable-alien-laser', 'alien_laser.webp'],
  ].flatMap(([id, file]) => {
    const load = Object.entries(futuristicCollectableFiles).find(([path]) =>
      path.endsWith(`/collectables/${file}`),
    )?.[1];
    return load === undefined ? [] : [[`${id}.webp`, load]];
  }),
);

/** The game's registry: base art eagerly, each style's own art lazily. */
export const assetRegistry = new AssetRegistry(
  import.meta.glob<string>('../../../assets/images/design/*.svg', { query: '?url', import: 'default', eager: true }),
  {
    modern: import.meta.glob<string>('../../../assets/images/styles/modern/*.{svg,png,webp}', { query: '?url', import: 'default' }),
    retro: import.meta.glob<string>('../../../assets/images/styles/retro/*.{svg,png}', { query: '?url', import: 'default' }),
    futuristic: {
      ...import.meta.glob<string>('../../../assets/images/styles/futuristic/*.{svg,png,webp}', {
        query: '?url',
        import: 'default',
      }),
      ...FUTURISTIC_LOGICAL_SPRITES,
      ...futuristicCollectableAliases,
    },
  },
);
