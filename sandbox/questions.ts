/** The question window of the sandbox, in place of the ones of the browser. */
import { element } from './elements.ts';

export class Questions {
  readonly #window = element('dialog', 'sb-ask sb');
  readonly #title = element('h2');
  readonly #text = element('p');
  readonly #yes = element('button', 'is-main', 'Yes');
  readonly #no = element('button', '', 'Not yet');

  constructor(host: HTMLElement) {
    this.#title.id = 'sandbox-question';
    this.#window.setAttribute('aria-labelledby', this.#title.id);
    const form = element('form');
    form.method = 'dialog';
    this.#yes.value = 'yes';
    this.#no.value = 'no';
    const buttons = element('div', 'sb-buttons');
    buttons.append(this.#yes, this.#no);
    form.append(this.#title, this.#text, buttons);
    this.#window.append(form);
    host.append(this.#window);
  }

  /** Resolves to true when the user agrees; the Escape key says no. */
  ask(question: string, text: string): Promise<boolean> {
    return this.#open(question, text, false);
  }

  /** Something the user must see before going on. */
  async tell(title: string, text: string): Promise<void> {
    await this.#open(title, text, true);
  }

  #open(title: string, text: string, only: boolean): Promise<boolean> {
    this.#title.textContent = title;
    this.#text.textContent = text;
    this.#yes.textContent = only ? 'OK' : 'Yes';
    this.#no.hidden = only;
    this.#window.returnValue = '';
    this.#window.showModal();
    return new Promise((resolve) => {
      this.#window.addEventListener('close', () => {
        resolve(this.#window.returnValue === 'yes');
      }, { once: true });
    });
  }
}
