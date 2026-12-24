/**
 * Art per presentation style, keyed by logical asset id (spec 20.1).
 *
 * Today's sprites (`assets/images/design/*.svg`) are the vector base art
 * every style can fall back to. Futuristic registers its own approved sprite
 * files, loaded with the style. Retro and Modern deliberately register no
 * prepared raster sprite pack: Retro objects are drawn on the pixel grid, and
 * Modern objects resolve to SVG base art while its remaining ship/effect
 * presentation is migrated to the approved SVG/CSS contract. Any missing style
 * asset falls back per logical ID, so a style never shows a hole.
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

  /** Art of `style` that only some players need, such as the weapon effect one player chose. */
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
  import.meta.glob<string>('../../../assets/images/design/*.svg', { query: '?url', import: 'default', eager: true }),
  { futuristic: async () => (await import('./futuristic-sprites.ts')).FUTURISTIC_SPRITES },
  {
    // The Santa ship fires this gift in Modern.
    modern: () => Promise.resolve(new Map([['player-shot-present', giftUrl]])),
    futuristic: async () => (await import('./player-fire-sprites.ts')).PLAYER_FIRE_SPRITES,
  },
);
