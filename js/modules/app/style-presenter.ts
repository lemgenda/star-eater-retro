/**
 * Which presentation style the game shows, and showing it (D-01, D-14,
 * prompt pack Stage 8). The wanted style is the profile's choice when
 * signed in, else the device setting; it is checked against the tier on
 * every load and every change, and a style above the tier falls back to
 * the highest one permitted. A style changes only the art and the page
 * theme, never the simulation.
 */
import { canUseStyle, permittedStyle, stylesFor, type Tier } from '../../../shared/accounts-contract.ts';
import type { VisualStyleId } from '../../../shared/visual-styles.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import { errorContext, logger } from '../core/logger.ts';
import type { SpriteCache } from '../render/sprite-cache.ts';

const HUD_ICON_FILES: Readonly<Record<string, string>> = {
  highscore: 'hud-top-highscore.svg',
  pause: 'hud-controls-pause.svg',
  'sound-on': 'hud-controls-sound-on.svg',
  'sound-off': 'hud-controls-sound-off.svg',
  score: 'hud-player-score.svg',
  level: 'hud-player-level.svg',
  life: 'hud-player-life.svg',
  shield: 'hud-player-shield.svg',
  star: 'hud-top-star.svg',
  ammo: 'hud-player-ammo.svg',
  'nose-beam': 'hud-player-nose-beam.svg',
  'star-power': 'hud-player-star-power.svg',
  radar: 'hud-player-radar.svg',
  'ion-pulse': 'hud-player-ion-pulse.svg',
  'endless-mode': 'hud-player-endless-mode.svg',
  'star-blaster': 'hud-player-star-blaster.svg',
};

function applyHudIcons(root: HTMLElement, style: VisualStyleId): void {
  for (const image of root.querySelectorAll<HTMLImageElement>('img[data-style-icon]')) {
    const icon = image.dataset['styleIcon'];
    if (icon === undefined) continue;
    const file = HUD_ICON_FILES[icon];
    if (file === undefined) continue;
    image.src =
      style === 'modern'
        ? `assets/images/styles/modern/hud/${icon}.svg`
        : `assets/images/branding/${file}`;
  }
}

export interface StylePresenterOptions {
  readonly sprites: Pick<SpriteCache, 'style' | 'load'>;
  /** Carries `data-style` for the CSS theme (spec 20.1). */
  readonly root: HTMLElement;
  /** The device setting, and storing it. */
  readonly device: () => VisualStyleId;
  readonly saveDevice: (style: VisualStyleId) => void;
  /** Stores the choice in the signed-in profile; rejects when the server refuses or cannot be reached. */
  readonly saveProfile: (style: VisualStyleId) => Promise<void>;
  /** Tells the rest of the presentation (the sound set) which style is shown. */
  readonly shown?: (style: VisualStyleId) => void;
}

export class StylePresenter {
  readonly #o: StylePresenterOptions;
  #tier: Tier = 'tourist';
  #signedIn = false;
  #profile: VisualStyleId | null = null;
  #loaded: VisualStyleId | null = null;
  #queue: Promise<void> = Promise.resolve();

  constructor(options: StylePresenterOptions) {
    this.#o = options;
  }

  /** The style asked for: the profile's when signed in and set, else the device's. */
  get wanted(): VisualStyleId {
    return (this.#signedIn ? this.#profile : null) ?? this.#o.device();
  }

  /** The style shown: the wanted one, or the highest the tier permits. */
  get current(): VisualStyleId {
    return permittedStyle(this.#tier, this.wanted);
  }

  /** The styles this player may choose, in display order. */
  get allowed(): readonly VisualStyleId[] {
    return stylesFor(this.#tier);
  }

  get tier(): Tier {
    return this.#tier;
  }

  /** A sign-in, sign-out or tier change: check the wanted style again and show the result. */
  account(tier: Tier, signedIn: boolean): Promise<void> {
    this.#tier = tier;
    this.#signedIn = signedIn;
    if (!signedIn) this.#profile = null;
    return this.#check();
  }

  /** The profile's stored choice, after a profile load or save. */
  profile(style: VisualStyleId | null): Promise<void> {
    this.#profile = style;
    return this.#check();
  }

  /** The player picks a style: kept on the device and, signed in, in the profile. */
  async choose(style: VisualStyleId): Promise<void> {
    if (!canUseStyle(this.#tier, style)) {
      logger.warning('style.refused', { style, tier: this.#tier });
      return;
    }
    this.#o.saveDevice(style);
    if (this.#signedIn) {
      this.#profile = style;
      try {
        await this.#o.saveProfile(style);
      } catch (error) {
        if (!(error instanceof AccountsError)) throw error;
        logger.warning('style.profileSaveFailed', { style, ...errorContext(error) });
      }
    }
    await this.show();
  }

  #check(): Promise<void> {
    const wanted = this.wanted;
    const style = this.current;
    if (style !== wanted) logger.info('style.fallback', { wanted, style, tier: this.#tier });
    return this.show();
  }

  /**
   * Load the current style's art (if not loaded) and theme the page.
   * Loads run one after another; a failed load is logged and the page keeps
   * the art it had, so the next change can still load.
   */
  show(): Promise<void> {
    const style = this.current;
    const next = this.#queue.then(async () => {
      if (this.#loaded !== style || this.#o.sprites.style !== style) {
        await this.#o.sprites.load(style);
        this.#loaded = style;
      }
      this.#o.root.dataset['style'] = style;
      applyHudIcons(this.#o.root, style);
      this.#o.shown?.(style);
    });
    this.#queue = next.catch((error: unknown) => {
      if (!(error instanceof Error)) throw error;
      logger.error('style.loadFailed', { style, ...errorContext(error) });
    });
    return this.#queue;
  }
}
