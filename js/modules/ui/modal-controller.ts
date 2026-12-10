/** Native dialog wrapper: focus return and a promise of the return value. */
export interface ModalOptions {
  /** When false, Escape does not close the dialog (an explicit choice is needed). */
  readonly dismissable: boolean;
}

export class ModalController {
  readonly #stack: { dialog: HTMLDialogElement; returnFocus: Element | null }[] = [];

  get anyOpen(): boolean {
    return this.#stack.length > 0;
  }

  open(dialog: HTMLDialogElement, options: ModalOptions): Promise<string> {
    const returnFocus = document.activeElement;
    dialog.returnValue = '';
    const onCancel = (event: Event): void => {
      if (!options.dismissable) event.preventDefault();
    };
    dialog.addEventListener('cancel', onCancel);
    this.#stack.push({ dialog, returnFocus });
    dialog.showModal();
    return new Promise((resolve) => {
      dialog.addEventListener(
        'close',
        () => {
          dialog.removeEventListener('cancel', onCancel);
          const index = this.#stack.findIndex((s) => s.dialog === dialog);
          const entry = index >= 0 ? this.#stack.splice(index, 1)[0] : undefined;
          const target = entry?.returnFocus;
          if (target instanceof HTMLElement && target.isConnected) target.focus();
          resolve(dialog.returnValue);
        },
        { once: true },
      );
    });
  }

  close(dialog: HTMLDialogElement, value = ''): void {
    if (dialog.open) dialog.close(value);
  }
}
