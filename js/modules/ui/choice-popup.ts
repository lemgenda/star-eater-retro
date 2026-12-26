/**
 * The small window over the cockpit that asks one question: what to do with a
 * game mode, which saved game to load, which one to overwrite. The answers
 * are radio buttons with one of them chosen beforehand; what an answer costs
 * or ends is shown with it.
 */
import { byId, make, setText } from './dom.ts';
import { t } from './i18n.ts';
import type { ModalController } from './modal-controller.ts';

export interface Choice {
  readonly value: string;
  readonly label: string;
  /** Behind the label: a date, or what the choice costs. */
  readonly note?: string;
  /** Shown as soon as this answer is chosen: what will be lost. */
  readonly warning?: string;
  /** It cannot be chosen now; `note` says why. */
  readonly off?: boolean;
  /** The answer starts a new run, for which assist mode can be chosen. */
  readonly assist?: boolean;
}

export interface Question {
  readonly title: string;
  readonly text?: string;
  readonly choices: readonly Choice[];
  /** The answer chosen beforehand; without it the first one that can be chosen. */
  readonly chosen?: string;
  readonly confirm?: string;
}

const CONFIRMED = 'ok';

export class ChoicePopup {
  readonly dialog = byId('dlg-choice', HTMLDialogElement);
  readonly #modals: Pick<ModalController, 'open'>;
  readonly #list = byId('choice-list', HTMLElement);
  readonly #text = byId('choice-text', HTMLElement);
  readonly #warning = byId('choice-warning', HTMLElement);
  readonly #assist = byId('choice-assist', HTMLElement);
  readonly #confirm = byId('choice-confirm', HTMLButtonElement);
  readonly #cancel = byId('choice-cancel', HTMLButtonElement);

  constructor(modals: Pick<ModalController, 'open'>) {
    this.#modals = modals;
  }

  /** The value of the answer, or null when the player goes back. */
  async ask(question: Question): Promise<string | null> {
    this.#head(question.title, question.text ?? '');
    const first = question.choices.find((choice) => choice.value === question.chosen && choice.off !== true) ?? question.choices.find((choice) => choice.off !== true);
    this.#list.replaceChildren(...question.choices.map((choice) => this.#row(choice, choice === first)));
    setText(this.#confirm, question.confirm ?? t('choice.confirm'));
    this.#confirm.disabled = first === undefined;
    this.#cancel.hidden = false;
    this.#explain(first);
    const answered = this.#modals.open(this.dialog, { dismissable: true });
    this.#list.querySelector<HTMLInputElement>('input:checked')?.focus();
    const confirmed = (await answered) === CONFIRMED;
    return confirmed ? (this.#list.querySelector<HTMLInputElement>('input:checked')?.value ?? null) : null;
  }

  /** A message with one button. */
  async tell(title: string, text: string): Promise<void> {
    this.#head(title, text);
    this.#list.replaceChildren();
    setText(this.#confirm, t('choice.understood'));
    this.#confirm.disabled = false;
    this.#cancel.hidden = true;
    this.#explain(undefined);
    await this.#modals.open(this.dialog, { dismissable: true });
  }

  #head(title: string, text: string): void {
    setText(byId('choice-title', HTMLElement), title);
    setText(this.#text, text);
    this.#text.hidden = text === '';
  }

  #row(choice: Choice, checked: boolean): HTMLElement {
    const row = make('label', undefined, 'choice');
    const input = make('input');
    input.type = 'radio';
    input.name = 'choice';
    input.value = choice.value;
    input.checked = checked;
    input.disabled = choice.off === true;
    input.addEventListener('change', () => {
      this.#explain(choice);
    });
    const words = make('span', undefined, 'choice-words');
    words.append(make('span', choice.label));
    if (choice.note !== undefined) words.append(make('small', choice.note));
    row.append(input, words);
    return row;
  }

  #explain(choice: Choice | undefined): void {
    setText(this.#warning, choice?.warning ?? '');
    this.#assist.hidden = choice?.assist !== true;
  }
}
