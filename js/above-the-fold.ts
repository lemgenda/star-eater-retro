/**
 * Above-the-fold boot: localise static text, open the intro dialog, then
 * lazy-load the game orchestrator (main.ts) and its stylesheet.
 */
import { installCrashReporter } from './modules/core/crash-reporter.ts';
import { errorContext, logger } from './modules/core/logger.ts';
import { readSavedLocale } from './modules/persistence/saved-locale.ts';
import { applyStaticText, byId } from './modules/ui/dom.ts';
import { showFatal } from './modules/ui/fatal-error.ts';
import { retryImages } from './modules/ui/image-retry.ts';
import { wireModalClose } from './modules/ui/modal-close.ts';
import { paintRetroIcons } from './modules/ui/retro-icon-buttons.ts';
import { pickLocale, setLocale } from './modules/ui/i18n.ts';
import { isLocale, type Locale } from '../shared/locales.ts';

installCrashReporter(window);

function savedLocale(): Locale | null {
  // localStorage itself throws where storage is blocked (a DOMException).
  try {
    const saved = readSavedLocale(localStorage);
    return saved !== null && isLocale(saved) ? saved : null;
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
paintRetroIcons();
retryImages(document);
wireModalClose();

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
    if (intro.open) intro.close();
    showFatal('error.config');
  });
