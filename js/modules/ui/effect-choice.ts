/** One weapon's effect choice in the hangar: a radio button with a picture for each prepared effect. */
import { WEAPON_EFFECTS, type PlayerWeapon } from '../../../shared/weapon-loadout.ts';
import { detach } from '../core/detach.ts';
import { byId, make } from './dom.ts';
import { t } from './i18n.ts';
import type { StringKey } from './strings-en.ts';

const SPRITE_WORD: Readonly<Record<PlayerWeapon, string>> = { blaster: 'shot', beam: 'beam', ion: 'burst' };

export class EffectChoice {
  readonly #weapon: PlayerWeapon;
  readonly #box: HTMLElement;

  constructor(weapon: PlayerWeapon) {
    this.#weapon = weapon;
    this.#box = byId(`ship-effect-${weapon}`, HTMLElement);
  }

  get value(): string {
    return this.#box.querySelector<HTMLInputElement>('input:checked')?.value ?? WEAPON_EFFECTS[this.#weapon][0];
  }

  show(chosen: string): void {
    const pictures = new Map<string, HTMLElement>();
    this.#box.replaceChildren(
      ...WEAPON_EFFECTS[this.#weapon].map((effect) => {
        const label = make('label', undefined, 'effect-choice');
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = `ship-effect-${this.#weapon}`;
        radio.value = effect;
        radio.checked = effect === chosen;
        const picture = make('span', undefined, `effect-picture effect-picture-${SPRITE_WORD[this.#weapon]}`);
        picture.setAttribute('aria-hidden', 'true');
        pictures.set(effect, picture);
        label.append(radio, picture, make('span', t(`ship.effect.${effect}` as StringKey)));
        return label;
      }),
    );
    detach(this.#paint(pictures), 'hangar.effectPicturesRejected');
  }

  /** The pictures belong to Futuristic, so they are fetched only when it shows this form. */
  async #paint(pictures: ReadonlyMap<string, HTMLElement>): Promise<void> {
    const { PLAYER_FIRE_SPRITES } = await import('../render/player-fire-sprites.ts');
    for (const [effect, picture] of pictures) {
      const url = PLAYER_FIRE_SPRITES.get(`player-${SPRITE_WORD[this.#weapon]}-${effect}`);
      if (url !== undefined) picture.style.backgroundImage = `url("${url}")`;
    }
  }
}
