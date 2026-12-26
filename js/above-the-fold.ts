/**
 * Above-the-fold boot: localise static text, show the start screen and
 * the opening film over it, then lazy-load the game orchestrator (main.ts)
 * and its stylesheet.
 */
import './modules/config/zod-setup.ts';
import { readDevOptions } from './modules/app/dev-options.ts';
import { installCrashReporter } from './modules/core/crash-reporter.ts';
import { errorContext, logger } from './modules/core/logger.ts';
import { readEarlySettings, type EarlySettings } from './modules/persistence/saved-settings.ts';
import { Opening } from './modules/scenes/opening.ts';
import { applyStaticText, byId } from './modules/ui/dom.ts';
import { showFatal } from './modules/ui/fatal-error.ts';
import { retryImages } from './modules/ui/image-retry.ts';
import { wireModalClose } from './modules/ui/modal-close.ts';
import { CockpitView } from './modules/ui/cockpit/cockpit-view.ts';
import { StartWindow } from './modules/ui/cockpit/start-window.ts';
import { HoloPlacer } from './modules/ui/holo/holo-place.ts';
import { TypingView } from './modules/ui/holo/typing-view.ts';
import { pickLocale, setLocale } from './modules/ui/i18n.ts';
import { isLocale } from '../shared/locales.ts';

installCrashReporter(window);

function savedSettings(): EarlySettings {
  // localStorage itself throws where storage is blocked (a DOMException).
  try {
    return readEarlySettings(localStorage);
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    logger.warning('boot.settingsUnavailable', errorContext(error));
    return { locale: null, films: true };
  }
}

const saved = savedSettings();
const locale = pickLocale(saved.locale !== null && isLocale(saved.locale) ? saved.locale : null, navigator.languages);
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
const { cutScenes } = readDevOptions(location.search, import.meta.env.DEV || import.meta.env.MODE === 'browser-test');
// Over the start screen, which is ready behind it. A link from an email leads straight to its window.
const opening = new Opening(cutScenes && saved.films && location.hash === '' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);

import('./main.ts')
  .then(async (mod) => {
    await mod.boot(intro, startWindow, opening);
  })
  .catch((error: unknown) => {
    logger.error('boot.failed', errorContext(error));
    if (intro.open) intro.close();
    showFatal('error.config');
  });
