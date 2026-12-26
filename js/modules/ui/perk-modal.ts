/**
 * The run perk choice at the start of Endless Mode and after a mini-boss
 * (design Section 8). Shows the
 * offered perks as cards with their effect and how often each was
 * picked, out of how often it can be; the dialog cannot be dismissed
 * without a choice.
 */
import type { PerkId, PerkOfferReason } from '../config/endless-schema.ts';
import type { GameConfig } from '../config/game-config.ts';
import { PERK_TEXT } from './perk-text.ts';
import { applyStaticText, byId, make } from './dom.ts';
import type { StringKey } from './strings-en.ts';
import { t } from './i18n.ts';
import type { ModalController } from './modal-controller.ts';

const isPerkId = (value: string): value is PerkId => value in PERK_TEXT;

const NOTE: Readonly<Record<PerkOfferReason, StringKey>> = { endlessStart: 'perk.noteStart', miniBoss: 'perk.note' };

export class PerkModal {
  readonly dialog = byId('dlg-perk', HTMLDialogElement);
  readonly #choices = byId('perk-choices', HTMLElement);
  readonly #note = byId('perk-note', HTMLElement);
  readonly #config: GameConfig;
  readonly #modals: ModalController;

  constructor(config: GameConfig, modals: ModalController) {
    this.#config = config;
    this.#modals = modals;
  }

  /** Offer `choices`; resolves with the perk picked. */
  async choose(choices: readonly PerkId[], held: Partial<Record<PerkId, number>>, reason: PerkOfferReason): Promise<PerkId> {
    // The key stays on the note, so a language change re-renders this reason's text.
    this.#note.dataset['i18n'] = NOTE[reason];
    applyStaticText(this.dialog);
    this.#choices.replaceChildren(...choices.map((id) => this.#button(id, held[id] ?? 0)));
    const picked = await this.#modals.open(this.dialog, { dismissable: false });
    const fallback = choices[0];
    if (isPerkId(picked) && choices.includes(picked)) return picked;
    if (fallback === undefined) throw new Error('No perks were offered');
    return fallback;
  }

  #button(id: PerkId, held: number): HTMLButtonElement {
    const perk = this.#config.endless.perks.list.find((p) => p.id === id);
    if (perk === undefined) throw new Error(`No perk is called "${id}"`);
    const text = PERK_TEXT[id];
    const button = make('button', undefined, 'perk-choice');
    button.type = 'button';
    button.addEventListener('click', () => {
      this.#modals.close(this.dialog, id);
    });
    button.append(
      make('strong', t(text.name)),
      make('span', t(text.effect, { value: Math.round(perk.value * 100), steps: perk.value })),
      make('small', t('perk.picked', { count: held, max: perk.maxPicks })),
    );
    return button;
  }
}
