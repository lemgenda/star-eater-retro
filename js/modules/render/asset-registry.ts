/**
 * Art per presentation style, keyed by logical asset id (spec 20.1).
 *
 * The vector objects of Modern (`assets/images/styles/modern/`) are the base
 * art every style can fall back to. Futuristic registers its own approved sprite
 * files, loaded with the style, and Modern its vector icons of projectiles and
 * collectables. Neither Retro nor Modern registers a raster sprite pack: Retro
 * draws its objects on the pixel grid. Any missing style asset falls back per
 * logical ID, so a style never shows a hole.
 */
import type { VisualStyleId } from '../../../shared/visual-styles.ts';
import giftUrl from '../../../assets/images/styles/modern/ships/vfx/gift.svg?url';
import { assetId } from './asset-id.ts';

/** Loads the URLs of a style's own art, by logical id, on demand. */
export type StyleArtLoader = () => Promise<ReadonlyMap<string, string>>;

const NO_ART: ReadonlyMap<string, string> = new Map();

export class AssetRegistry {
  readonly #base: ReadonlyMap<string, string>;
  readonly #styles: Partial<Record<VisualStyleId, StyleArtLoader>>;
  readonly #choices: Partial<Record<VisualStyleId, StyleArtLoader>>;

  /** `base` maps file paths to URLs of the base art; `styles` holds the loader of each style that has art of its own; `choices` the art fetched only when it is first drawn. */
  constructor(
    base: Record<string, string>,
    styles: Partial<Record<VisualStyleId, StyleArtLoader>>,
    choices: Partial<Record<VisualStyleId, StyleArtLoader>> = {},
  ) {
    this.#base = new Map(Object.entries(base).map(([path, url]) => [assetId(path), url]));
    this.#styles = styles;
    this.#choices = choices;
  }

  /** Every logical id of the base art. */
  ids(): readonly string[] {
    return [...this.#base.keys()];
  }

  /** The art `style` draws itself; every other id falls back to the base. */
  async own(style: VisualStyleId): Promise<ReadonlyMap<string, string>> {
    return (await this.#styles[style]?.()) ?? NO_ART;
  }

  /** Art of `style` that only some players need, such as the weapon effect one player chose, or the attacks of one boss. */
  async choices(style: VisualStyleId): Promise<ReadonlyMap<string, string>> {
    return (await this.#choices[style]?.()) ?? NO_ART;
  }

  /** URL of every logical id for `style`: its own file where it has one, else the base art. A style may own ids the base has not. */
  async resolve(style: VisualStyleId): Promise<Map<string, string>> {
    return new Map([...this.#base, ...(await this.own(style))]);
  }
}

/** The game's registry: base art eagerly, a style's own art when the style loads. */
export const assetRegistry = new AssetRegistry(
  import.meta.glob<string>([
    '../../../assets/images/styles/modern/{bosses,enemies}/*.svg',
    '../../../assets/images/styles/modern/collectables/{,solid/}collectable-*.svg',
    '../../../assets/images/styles/modern/projectiles/projectile-*.svg',
    '../../../assets/images/styles/modern/ships/player-*.svg',
  ], { query: '?url', import: 'default', eager: true }),
  {
    modern: async () => (await import('./modern-sprites.ts')).MODERN_SPRITES,
    futuristic: async () => (await import('./futuristic-sprites.ts')).FUTURISTIC_SPRITES,
  },
  {
    // The Santa ship fires this gift in Modern.
    modern: () => Promise.resolve(new Map([['player-shot-present', giftUrl]])),
    futuristic: async () => new Map([
      ...(await import('./player-fire-sprites.ts')).PLAYER_FIRE_SPRITES,
      ...(await import('./boss-attack-sprites.ts')).BOSS_ATTACK_SPRITES,
      ...(await import('./wingman-sprites.ts')).WINGMAN_SPRITES,
    ]),
  },
);
