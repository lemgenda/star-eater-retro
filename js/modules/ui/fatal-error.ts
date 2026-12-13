/** The fatal error dialog: the one way the game reports it cannot go on. */
import type { StringKey } from './strings-en.ts';
import { applyStaticText, byId } from './dom.ts';

/**
 * Show `#dlg-error` with the message `key`. The key is stored on the text
 * node, so a later locale change re-renders this message, not the default.
 */
export function showFatal(key: StringKey): void {
  const text = byId('error-text', HTMLElement);
  text.dataset['i18n'] = key;
  applyStaticText(byId('dlg-error', HTMLDialogElement));
  const dialog = byId('dlg-error', HTMLDialogElement);
  if (!dialog.open) dialog.showModal();
}
