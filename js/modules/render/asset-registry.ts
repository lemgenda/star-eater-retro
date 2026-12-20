/**
 * Art per presentation style, keyed by the logical sprite ids used by game
 * data. Style art is nested by purpose; these adapters deliberately map
 * folder/file names to the stable ids used by the simulation.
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
   * style's logical sprite ids to its own files' loaders.
   */
  constructor(base: Record<string, string>, styles: Partial<Record<VisualStyleId, Record<string, AssetLoader>>>) {
    this.#base = byId(base);
    this.#styles = new Map(
      Object.entries(styles).map(([style, files]) => [
        style as VisualStyleId,
        new Map([...byId(files)].filter(([id]) => this.#base.has(id))),
      ]),
    );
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

function collectableId(filename: string): string {
  return `collectable-${assetId(filename).replaceAll('_', '-')}`;
}

function modernAssets(files: Record<string, AssetLoader>): Record<string, AssetLoader> {
  const mapped: Record<string, AssetLoader> = {};
  const enemyTypes = ['beam-shooter', 'destroyer', 'rammer', 'shooter'] as const;
  const variants = ['blue', 'pink', 'silver', 'teal'] as const;
  for (const [path, load] of Object.entries(files)) {
    const relative = path.split('/styles/modern/')[1] ?? '';
    const segments = relative.split('/');
    const file = segments.at(-1) ?? '';
    const stem = assetId(file);
    if (segments[0] === 'collectables' && file.endsWith('.svg')) {
      mapped[collectableId(file)] = load;
      continue;
    }
    if (segments[0] !== 'player-enemies' || !file.endsWith('.svg')) continue;
    if (stem === 'player-ship') {
      mapped['player-avatar'] = load;
      continue;
    }
    if (['biohazard-titan', 'cosmic-horror', 'meteor-commander', 'skull-reaper', 'the-machine'].includes(stem)) {
      mapped[`boss-${stem}`] = load;
      continue;
    }
    if (enemyTypes.includes(stem as (typeof enemyTypes)[number])) {
      for (const variant of variants) mapped[`enemy-${stem}-${variant}`] = load;
    }
  }
  return mapped;
}

function futuristicAssets(files: Record<string, AssetLoader>): Record<string, AssetLoader> {
  const mapped: Record<string, AssetLoader> = {};
  for (const [path, load] of Object.entries(files)) {
    const relative = path.split('/styles/futuristic/')[1] ?? '';
    const segments = relative.split('/');
    const file = segments.at(-1) ?? '';
    if (segments[0] === 'collectables' && file.endsWith('.webp')) {
      mapped[collectableId(file)] = load;
      continue;
    }
    if (segments[0] !== 'ships' || !file.endsWith('.webp')) continue;
    if (segments[1] === 'bosses' && segments.length === 4) {
      mapped[`boss-${segments[2]}`] = load;
      continue;
    }
    if (segments[1] === 'enemies' && segments.length === 4) {
      const archetype = segments[2];
      const stem = assetId(file);
      const suffix = `-${archetype}`;
      if (stem.endsWith(suffix)) {
        const variant = stem.slice(0, -suffix.length);
        if (['blue', 'pink', 'silver', 'teal'].includes(variant)) mapped[`enemy-${archetype}-${variant}`] = load;
      }
    }
  }
  return mapped;
}

const modernFiles = import.meta.glob<string>('../../../assets/images/styles/modern/**/*.{svg,png,webp}', {
  query: '?url',
  import: 'default',
});
const futuristicFiles = import.meta.glob<string>('../../../assets/images/styles/futuristic/**/*.{svg,png,webp}', {
  query: '?url',
  import: 'default',
});

/** The game's registry: base art eagerly, each style's own art lazily. */
export const assetRegistry = new AssetRegistry(
  import.meta.glob<string>('../../../assets/images/design/*.svg', { query: '?url', import: 'default', eager: true }),
  {
    modern: modernAssets(modernFiles),
    retro: import.meta.glob<string>('../../../assets/images/styles/retro/*.{svg,png}', { query: '?url', import: 'default' }),
    futuristic: futuristicAssets(futuristicFiles),
  },
);
