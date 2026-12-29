/**
 * How this device can keep the game on its home screen. Chrome on Android
 * hands over its own window once, early in the visit, so the boot script
 * builds this before the game loads. An iPhone or iPad has no such window: the
 * player does it in the menu of the browser.
 */
import { isUntested } from '../ui/device-notice.ts';

/** What Chrome fires when the page can be installed; not in the types of the DOM. */
interface InstallEvent extends Event {
  prompt(): Promise<{ readonly outcome: 'accepted' | 'dismissed' }>;
}

const isInstallEvent = (event: Event): event is InstallEvent => 'prompt' in event && typeof event.prompt === 'function';

export type InstallWay = 'prompt' | 'menu';

export interface InstallDevice {
  /** A touch screen is the main pointer. */
  readonly touch: boolean;
  /** The page runs as an app: from the home screen or the Android app. Asked before the game goes full screen by itself. */
  readonly installed: boolean;
  readonly browser: Pick<Navigator, 'vendor'> & { readonly standalone?: boolean };
}

export class InstallSource {
  readonly #device: InstallDevice;
  #event: InstallEvent | null = null;
  #changed: () => void = () => undefined;

  constructor(target: Pick<Window, 'addEventListener'>, device: InstallDevice) {
    this.#device = device;
    if (!device.touch || device.installed) return;
    target.addEventListener('beforeinstallprompt', (event) => {
      if (!isInstallEvent(event)) return;
      // The game asks at a better moment than the browser would.
      event.preventDefault();
      this.#set(event);
    });
    target.addEventListener('appinstalled', () => {
      this.#set(null);
    });
  }

  /** Null where the game is installed already, or cannot be. */
  get way(): InstallWay | null {
    const { touch, installed, browser } = this.#device;
    if (installed) return null;
    if (this.#event !== null) return 'prompt';
    return touch && isUntested(browser) && browser.standalone !== true ? 'menu' : null;
  }

  onChange(changed: () => void): void {
    this.#changed = changed;
  }

  /** The window of the browser; it can be shown once. Whether the player installed the game. */
  async install(): Promise<boolean> {
    const event = this.#event;
    if (event === null) return false;
    this.#set(null);
    const { outcome } = await event.prompt();
    return outcome === 'accepted';
  }

  #set(event: InstallEvent | null): void {
    this.#event = event;
    this.#changed();
  }
}
