/**
 * The close button in the corner of a dialog. It answers like Escape, with an
 * empty return value, unless the button carries a value of its own.
 */
export function wireModalClose(root: ParentNode = document): void {
  for (const button of root.querySelectorAll<HTMLButtonElement>('dialog > .modal-close, dialog.holo .holo-close')) {
    button.addEventListener('click', () => {
      button.closest('dialog')?.close(button.value);
    });
  }
}
