/**
 * Above-the-fold boot: localise static text, show the start screen and
 * the opening film over it, then lazy-load the game orchestrator (main.ts)
 * and its stylesheet.
 */
import './modules/config/zod-setup.ts';
import { InstallSource } from './modules/app/install-source.ts';
import { readDevOptions } from './modules/app/dev-options.ts';
import { detach } from './modules/core/detach.ts';
import { installCrashReporter } from './modules/core/crash-reporter.ts';
import { errorContext, logger } from './modules/core/logger.ts';
import { firstOpening, NOTHING_SAVED, readEarlySettings, type EarlySettings } from './modules/persistence/saved-settings.ts';
import { registerOffline } from './modules/offline/register.ts';
import { Opening } from './modules/scenes/opening.ts';
import { askOnUntestedDevice } from './modules/ui/device-notice.ts';
import { applyStaticText, byId } from './modules/ui/dom.ts';
import { showFatal } from './modules/ui/fatal-error.ts';
import { showMuted } from './modules/ui/mute-choice.ts';
import { retryImages } from './modules/ui/image-retry.ts';
import { wireModalClose } from './modules/ui/modal-close.ts';
import { CockpitView } from './modules/ui/cockpit/cockpit-view.ts';
import { StartWindow } from './modules/ui/cockpit/start-window.ts';
import { HoloPlacer } from './modules/ui/holo/holo-place.ts';
import { TypingView } from './modules/ui/holo/typing-view.ts';
import { browserHints, pickLocale, setLocale } from './modules/ui/i18n.ts';
import { isLocale, type Locale } from '../shared/locales.ts';

installCrashReporter(window);
// The browser offers its install window once, perhaps before the game has loaded.
const install = new InstallSource(window, {
  touch: window.matchMedia('(pointer: coarse)').matches,
  installed: window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches,
  browser: navigator,
});

function savedSettings(): EarlySettings {
  // localStorage itself throws where storage is blocked (a DOMException).
  try {
    return readEarlySettings(localStorage);
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    logger.warning('boot.settingsUnavailable', errorContext(error));
    return NOTHING_SAVED;
  }
}

/**
 * A refresh on a computer. The game never loads its page again by itself; a phone
 * does, when it had put the tab away, and shows the film only once.
 */
function refreshed(): boolean {
  const reload = performance.getEntriesByType('navigation').some((e) => e instanceof PerformanceNavigationTiming && e.type === 'reload');
  return reload && !window.matchMedia('(pointer: coarse)').matches;
}

function firstPage(): boolean {
  try {
    return firstOpening(sessionStorage, refreshed());
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    logger.warning('boot.sessionUnavailable', errorContext(error));
    return true;
  }
}

const saved = savedSettings();
const known = (value: string | null): Locale | null => (value !== null && isLocale(value) ? value : null);
const locale = pickLocale({ device: known(saved.locale), account: known(saved.accountLocale), ...browserHints() });
setLocale(locale);
document.documentElement.lang = locale;
applyStaticText();
retryImages(document);
wireModalClose();
showMuted(saved.muted);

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
const asks = (query: string): boolean => window.matchMedia(query).matches;
// The wish of the system counts until the player has settings of their own, as everywhere in the game.
const films = saved.films ?? !asks('(prefers-reduced-motion: reduce)');
// Over the start screen, which is ready behind it. A link from an email leads straight to its window.
// An upright phone is asked to turn first, and the film waits for the answer. The question shows at
// once; its buttons work as soon as the game has loaded (ui/turn-prompt.ts). On a device the game was
// not tested on, the film waits for that answer too.
const upright = saved.landscape && asks('(pointer: coarse)') && asks('(orientation: portrait)');
const opening = new Opening(cutScenes && films && location.hash === '' && firstPage(), upright, () => askOnUntestedDevice(navigator, () => localStorage));
const question = byId('dlg-turn', HTMLDialogElement);
if (upright) question.showModal();

// The dev server has no worker file.
if (import.meta.env.PROD) detach(registerOffline(navigator, document.baseURI), 'offline.registerRejected');

import('./main.ts')
  .then(async (mod) => {
    await mod.boot(intro, startWindow, opening, install);
  })
  .catch((error: unknown) => {
    logger.error('boot.failed', errorContext(error));
    opening.skip();
    question.close();
    byId('dlg-device', HTMLDialogElement).close();
    if (intro.open) intro.close();
    showFatal('error.config');
  });
