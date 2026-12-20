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
const futuristicFiles = import.meta.glob<string>([
  '../../../assets/images/styles/futuristic/*.{svg,png,webp}',
  '../../../assets/images/styles/futuristic/ships/enemies/*/*.webp',
  '../../../assets/images/styles/futuristic/ships/bosses/*/*.webp',
], { query: '?url', import: 'default' });
const futuristicCollectableFiles = import.meta.glob<string>(
  '../../../assets/images/styles/futuristic/collectables/*.webp',
  { query: '?url', import: 'default' },
);

/**
 * Config sprite IDs are deliberately stable gameplay identifiers. These
 * aliases connect them to the nested Futuristic ship artwork without
 * flattening directories or allowing same-named VFX files to collide.
 */
function futuristicAsset(path: string): AssetLoader {
  const loader = futuristicFiles[path];
  if (loader === undefined) throw new Error(`Missing Futuristic asset: ${path}`);
  return loader;
}

const FUTURISTIC_COLLECTABLES = [
  'alien_laser', 'ammo_storage', 'armour_plate', 'azure_bomb', 'battery_bank', 'battery_pack',
  'blue_star', 'bullet', 'bullet_pack', 'engine_parts', 'gold_star', 'green_star', 'hull_plate',
  'load_token', 'purple_star', 'red_rocket', 'save_token', 'shield_generator', 'shield_upgrade',
  'star_blaster', 'star_energy', 'structural_element', 'welding_set',
] as const;

/** The two seasonal-only collectables are intentionally absent until their event rules are approved. */
function futuristicCollectableAsset(path: string): AssetLoader {
  const loader = futuristicCollectableFiles[path];
  if (loader === undefined) throw new Error(`Missing Futuristic collectable asset: ${path}`);
  return loader;
}

const futuristicCollectableSprites: Record<string, AssetLoader> = Object.fromEntries(
  FUTURISTIC_COLLECTABLES.map((name) => {
    const source = `../../../assets/images/styles/futuristic/collectables/${name}.webp`;
    const logical = `../../../assets/images/styles/futuristic/collectable-${name.replaceAll('_', '-')}.webp`;
    return [logical, futuristicCollectableAsset(source)];
  }),
);

const futuristicEnemyAndBossSprites: Record<string, AssetLoader> = {
  '../../../assets/images/styles/futuristic/enemy-rammer-teal.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/enemies/rammer/teal-rammer.webp'),
  '../../../assets/images/styles/futuristic/enemy-rammer-silver.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/enemies/rammer/silver-rammer.webp'),
  '../../../assets/images/styles/futuristic/enemy-rammer-blue.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/enemies/rammer/blue-rammer.webp'),
  '../../../assets/images/styles/futuristic/enemy-rammer-pink.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/enemies/rammer/pink-rammer.webp'),
  '../../../assets/images/styles/futuristic/enemy-shooter-teal.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/enemies/shooter/teal-shooter.webp'),
  '../../../assets/images/styles/futuristic/enemy-shooter-silver.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/enemies/shooter/silver-shooter.webp'),
  '../../../assets/images/styles/futuristic/enemy-shooter-blue.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/enemies/shooter/blue-shooter.webp'),
  '../../../assets/images/styles/futuristic/enemy-shooter-pink.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/enemies/shooter/pink-shooter.webp'),
  '../../../assets/images/styles/futuristic/enemy-beam-shooter-teal.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/enemies/beam-shooter/teal-beam-shooter.webp'),
  '../../../assets/images/styles/futuristic/enemy-beam-shooter-silver.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/enemies/beam-shooter/silver-beam-shooter.webp'),
  '../../../assets/images/styles/futuristic/enemy-beam-shooter-blue.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/enemies/beam-shooter/blue-beam-shooter.webp'),
  '../../../assets/images/styles/futuristic/enemy-beam-shooter-pink.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/enemies/beam-shooter/pink-beam-shooter.webp'),
  '../../../assets/images/styles/futuristic/enemy-destroyer-teal.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/enemies/destroyer/teal-destroyer.webp'),
  '../../../assets/images/styles/futuristic/enemy-destroyer-silver.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/enemies/destroyer/silver-destroyer.webp'),
  '../../../assets/images/styles/futuristic/enemy-destroyer-blue.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/enemies/destroyer/blue-destroyer.webp'),
  '../../../assets/images/styles/futuristic/enemy-destroyer-pink.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/enemies/destroyer/pink-destroyer.webp'),
  '../../../assets/images/styles/futuristic/boss-meteor-commander.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/bosses/meteor-commander/meteor-commander.webp'),
  '../../../assets/images/styles/futuristic/boss-skull-reaper.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/bosses/skull-reaper/skull-reaper.webp'),
  '../../../assets/images/styles/futuristic/boss-the-machine.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/bosses/the-machine/the-machine.webp'),
  '../../../assets/images/styles/futuristic/boss-biohazard-titan.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/bosses/biohazard-titan/biohazard-titan.webp'),
  '../../../assets/images/styles/futuristic/boss-cosmic-horror.webp': futuristicAsset('../../../assets/images/styles/futuristic/ships/bosses/cosmic-horror/cosmic-horror.webp'),
};

export const assetRegistry = new AssetRegistry(
  import.meta.glob<string>('../../../assets/images/design/*.svg', { query: '?url', import: 'default', eager: true }),
  {
    // Modern intentionally uses vector base art; do not re-enable the legacy WebP pack.
    modern: {},
    retro: import.meta.glob<string>('../../../assets/images/styles/retro/*.{svg,png}', { query: '?url', import: 'default' }),
    futuristic: { ...futuristicFiles, ...futuristicEnemyAndBossSprites, ...futuristicCollectableSprites },
  },
);
