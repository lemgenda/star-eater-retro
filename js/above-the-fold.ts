/**
 * Above-the-fold boot: localise static text, show the start screen, then
 * lazy-load the game orchestrator (main.ts) and its stylesheet.
 */
import './modules/config/zod-setup.ts';
import { installCrashReporter } from './modules/core/crash-reporter.ts';
import { errorContext, logger } from './modules/core/logger.ts';
import { readSavedLocale } from './modules/persistence/saved-locale.ts';
import { applyStaticText, byId } from './modules/ui/dom.ts';
import { showFatal } from './modules/ui/fatal-error.ts';
import { retryImages } from './modules/ui/image-retry.ts';
import { wireModalClose } from './modules/ui/modal-close.ts';
import { CockpitView } from './modules/ui/cockpit/cockpit-view.ts';
import { StartWindow } from './modules/ui/cockpit/start-window.ts';
import { HoloPlacer } from './modules/ui/holo/holo-place.ts';
import { TypingView } from './modules/ui/holo/typing-view.ts';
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
retryImages(document);
wireModalClose();

const intro = byId('dlg-intro', HTMLDialogElement);
intro.addEventListener('cancel', (event) => {
  event.preventDefault();
});
const cockpit = new CockpitView(intro);
const startWindow = new StartWindow(intro, (side) => {
  cockpit.light(side);
});
const windows = new HoloPlacer(intro);
new TypingView(() => {
  windows.place();
});
intro.showModal();

import('./main.ts')
  .then(async (mod) => {
    await mod.boot(intro, startWindow);
  })
  .catch((error: unknown) => {
    logger.error('boot.failed', errorContext(error));
    if (intro.open) intro.close();
    showFatal('error.config');
  });
