/**
 * The pilot's portrait on the page Pilot of the Profile. The server paints
 * it in the style on show; until there is a picture, and whenever there can
 * be none, the generated 8 x 8 creature stands in.
 */
import { AVATAR_SEED_MAX } from '../../../shared/accounts-contract.ts';
import { PORTRAIT_PX, type PilotStatus } from '../../../shared/pilot-contract.ts';
import { PIXEL_ART_STYLES, type VisualStyleId } from '../../../shared/visual-styles.ts';
import { AccountsError, type AccountsErrorCode } from '../accounts/api-transport.ts';
import type { PilotApi } from '../accounts/pilot-api.ts';
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import { randomSeed } from '../core/rng.ts';
import { renderAvatar } from './avatar-view.ts';
import { byId, setText } from './dom.ts';
import { t } from './i18n.ts';
import type { StringKey } from './strings-en.ts';

const REFUSED: Partial<Record<AccountsErrorCode, StringKey>> = {
  rateLimited: 'pilot.noneLeft',
  noToken: 'pilot.noToken',
  unavailable: 'pilot.closed',
  conflict: 'pilot.busy',
};

export class PilotPortrait {
  readonly #api: PilotApi;
  readonly #style: () => VisualStyleId;
  readonly #host = byId('profile-avatar', HTMLElement);
  /** The same picture as large as the green screen. */
  readonly #full = byId('portrait-full', HTMLButtonElement);
  readonly #tokenSpent: (left: number) => void;
  readonly #button = byId('profile-reroll', HTMLButtonElement);
  readonly #line = byId('profile-pilot-status', HTMLElement);
  #seed = 0;
  #status: PilotStatus | null = null;
  /** The picture on show, and its address in this page. */
  #shown: { readonly id: string; readonly url: string } | null = null;
  #working = false;
  /** Goes up each time the Profile opens: a late answer from before may belong to another account. */
  #visit = 0;

  /** `tokenSpent` hears how many Pilot Change Tokens are left after a new pilot. */
  constructor(api: PilotApi, style: () => VisualStyleId, tokenSpent: (left: number) => void = () => undefined) {
    this.#api = api;
    this.#style = style;
    this.#tokenSpent = tokenSpent;
    this.#full.addEventListener('keydown', (event) => {
      // Escape makes the picture small; it does not close the window as well.
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      this.#full.click();
    });
    this.#button.addEventListener('click', () => {
      if (this.#portraits) detach(this.#newPilot(), 'pilot.newRejected');
      else {
        this.#seed = randomSeed() % (AVATAR_SEED_MAX + 1);
        this.#creature();
      }
    });
  }

  /** The seed of the creature, stored with the profile. */
  get seed(): number {
    return this.#seed;
  }

  /** The creature of a loaded or saved profile; a picture on show stays. */
  profile(seed: number): void {
    this.#seed = seed;
    if (this.#shown === null) this.#creature();
  }

  /** The Profile opens: ask for the pilot and show it. */
  async open(): Promise<void> {
    this.#visit += 1;
    this.#working = false;
    this.#status = null;
    setText(this.#line, '');
    this.#creature();
    this.#label();
    try {
      this.#status = await this.#api.status();
    } catch (error) {
      if (!(error instanceof AccountsError)) throw error;
      logger.info('pilot.statusFailed', errorContext(error));
      return;
    }
    await this.restyle();
  }

  /** Show the pilot in the style on show; its first picture there is made now. */
  async restyle(): Promise<void> {
    const status = this.#status;
    if (status === null || this.#working) return;
    this.#label();
    const style = this.#style();
    const id = status.pictures[style];
    if (id !== undefined) await this.#show(id, style);
    else {
      this.#creature();
      if (status.pilot && status.ready) await this.#paint(() => this.#api.addPicture(style));
    }
  }

  /** Whether the button draws a pilot rather than a creature. */
  get #portraits(): boolean {
    return this.#status !== null && (this.#status.ready || this.#status.pilot);
  }

  async #newPilot(): Promise<void> {
    const before = this.#status?.tokens;
    await this.#paint(() => this.#api.newPilot(this.#style()));
    const left = this.#status?.tokens;
    if (left !== undefined && left !== before) this.#tokenSpent(left);
  }

  async #paint(ask: () => Promise<PilotStatus>): Promise<void> {
    const style = this.#style();
    const visit = this.#visit;
    this.#working = true;
    this.#label();
    setText(this.#line, t('pilot.painting'));
    let failure: AccountsError | null = null;
    let status = this.#status;
    try {
      status = await ask();
    } catch (error) {
      if (!(error instanceof AccountsError)) throw error;
      logger.info('pilot.paintFailed', errorContext(error));
      failure = error;
    }
    if (visit !== this.#visit) return;
    this.#status = status;
    this.#working = false;
    setText(this.#line, failure === null ? '' : t(REFUSED[failure.code] ?? 'pilot.failed'));
    this.#label();
    // The style may have changed while the picture was made; after a failure it is not asked for again.
    if (failure === null || this.#style() !== style) await this.restyle();
  }

  async #show(id: string, style: VisualStyleId): Promise<void> {
    if (this.#shown?.id === id) return;
    const visit = this.#visit;
    let blob: Blob;
    try {
      blob = await this.#api.picture(id);
    } catch (error) {
      if (!(error instanceof AccountsError)) throw error;
      logger.warning('pilot.pictureFailed', errorContext(error));
      this.#creature();
      return;
    }
    if (visit !== this.#visit || this.#style() !== style) return;
    this.#forget();
    const url = URL.createObjectURL(blob);
    this.#shown = { id, url };
    const img = document.createElement('img');
    img.className = 'avatar';
    img.src = url;
    img.width = PORTRAIT_PX[style];
    img.height = PORTRAIT_PX[style];
    img.alt = t('pilot.picture');
    this.#host.classList.toggle('is-smooth', !PIXEL_ART_STYLES.includes(style));
    this.#host.replaceChildren(img);
    this.#enlarge();
  }

  #creature(): void {
    this.#forget();
    this.#host.classList.remove('is-smooth');
    renderAvatar(this.#host, this.#seed);
    this.#enlarge();
  }

  /** The large picture is a copy of the small one. */
  #enlarge(): void {
    this.#full.className = `portrait-full${this.#host.classList.contains('is-smooth') ? ' is-smooth' : ''}`;
    this.#full.replaceChildren(...[...this.#host.childNodes].map((node) => node.cloneNode(true)));
  }

  #forget(): void {
    if (this.#shown !== null) URL.revokeObjectURL(this.#shown.url);
    this.#shown = null;
  }

  #label(): void {
    const status = this.#status;
    const portraits = this.#portraits;
    setText(this.#button, portraits ? t('pilot.new') : t('profile.reroll'));
    this.#button.disabled = this.#working || (portraits && (status?.ready !== true || status.left === 0 || status.tokens === 0));
    if (this.#working || status === null || !portraits) return;
    const why = !status.ready ? 'pilot.closed' : status.tokens === 0 ? 'pilot.noToken' : status.left === 0 ? 'pilot.noneLeft' : null;
    if (why !== null) setText(this.#line, t(why));
  }
}
