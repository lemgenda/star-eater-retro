/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { applyStaticText, byId } from '../../js/modules/ui/dom.ts';
import { showFatal } from '../../js/modules/ui/fatal-error.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { stringsEn } from '../../js/modules/ui/strings-en.ts';
import { stringsHr } from '../../js/modules/ui/strings-hr.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

describe('the window of a fatal error', () => {
  it('says what went wrong, also a second time while it is open', () => {
    const dialog = byId('dlg-error', HTMLDialogElement);
    showFatal('error.config');
    expect(dialog.open).toBe(true);
    showFatal('error.crash');
    expect(dialog.open).toBe(true);
    expect(byId('error-text', HTMLElement).textContent).toBe(stringsEn['error.crash']);
  });

  it('keeps its message when the language changes', () => {
    showFatal('error.crash');
    setLocale('hr');
    applyStaticText(document);
    expect(byId('error-text', HTMLElement).textContent).toBe(stringsHr['error.crash']);
  });
});
