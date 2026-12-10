/**
 * Above-the-fold boot: localise static text, open the intro dialog, then
 * lazy-load the game orchestrator (main.ts) and its stylesheet.
 */
import { errorContext, logger } from './modules/core/logger.ts';
import { applyStaticText, byId } from './modules/ui/dom.ts';
import { pickLocale, setLocale, type Locale } from './modules/ui/i18n.ts';

function savedLocale(): Locale | null {
  try {
    const raw = localStorage.getItem('star-eater:v1:settings');
    if (raw === null) return null;
    const match = /"locale":"(en|hr)"/.exec(raw);
    return match?.[1] === 'hr' ? 'hr' : match?.[1] === 'en' ? 'en' : null;
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    logger.warning('boot.localeUnavailable', errorContext(error));
    return null;
  }
}

const locale = pickLocale(savedLocale(), navigator.languages);
setLocale(locale);
document.documentElement.lang = locale;
applyStaticText();

const intro = byId('dlg-intro', HTMLDialogElement);
intro.addEventListener('cancel', (event) => {
  event.preventDefault();
});
intro.showModal();

import('./main.ts')
  .then(async (mod) => {
    await mod.boot(intro);
  })
  .catch((error: unknown) => {
    logger.error('boot.failed', errorContext(error));
    const dialog = byId('dlg-error', HTMLDialogElement);
    if (intro.open) intro.close();
    dialog.showModal();
  });
