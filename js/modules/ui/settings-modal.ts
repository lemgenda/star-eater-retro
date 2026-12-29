/** The settings: sound and language, the game, keys and touch. The last two show only where the device has them. */
import {
  ACTIONS,
  ADMIN_ACTIONS,
  BACKGROUND_DIM,
  KEY_SETS,
  SINGLE_KEY_ACTIONS,
  TOUCH_OPACITY,
  TOUCH_SIZE,
  defaultBindings,
  type Action,
  type Settings,
} from '../persistence/settings.ts';
import type { DeviceControls } from './device-controls.ts';
import { byId, make, percentRange, setText } from './dom.ts';
import { HoloPages } from './holo/holo-pages.ts';
import { getLocale, t } from './i18n.ts';
import { isLocale } from '../../../shared/locales.ts';

export interface SettingsModalOptions {
  get(): Settings;
  change(next: Settings): void;
  /** True for accounts with the `devTools` right: shows the admin keys. */
  admin(): boolean;
  readonly device: DeviceControls;
}

interface Slot {
  readonly action: Action;
  readonly set: number;
}

/** Binds `code` to one slot and frees it from every other slot, so no key does two things. */
function rebind(bindings: Settings['bindings'], slot: Slot, code: string): Settings['bindings'] {
  const next = { ...bindings };
  for (const action of ACTIONS) {
    const pair = next[action];
    next[action] = [pair[0] === code ? '' : pair[0], pair[1] === code ? '' : pair[1]];
  }
  const [first, second] = next[slot.action];
  next[slot.action] = slot.set === 0 ? [code, second] : [first, code];
  return next;
}

export class SettingsModal {
  readonly dialog = byId('dlg-settings', HTMLDialogElement);
  readonly #locale = byId('set-locale', HTMLSelectElement);
  readonly #music = byId('set-music', HTMLInputElement);
  readonly #sfx = byId('set-sfx', HTMLInputElement);
  readonly #muted = byId('set-muted', HTMLInputElement);
  readonly #musicMuted = byId('set-music-muted', HTMLInputElement);
  readonly #motion = byId('set-motion', HTMLInputElement);
  readonly #dim = byId('set-background-dim', HTMLInputElement);
  readonly #cutScenes = byId('set-cut-scenes', HTMLInputElement);
  readonly #inversion = byId('set-inversion', HTMLInputElement);
  readonly #font = byId('set-font', HTMLInputElement);
  readonly #single = byId('set-single', HTMLInputElement);
  readonly #holdToggle = byId('set-hold-toggle', HTMLInputElement);
  readonly #landscape = byId('set-landscape', HTMLInputElement);
  readonly #touchSize = byId('set-touch-size', HTMLInputElement);
  readonly #touchOpacity = byId('set-touch-opacity', HTMLInputElement);
  readonly #leftHanded = byId('set-left-handed', HTMLInputElement);
  readonly #vibration = byId('set-vibration', HTMLInputElement);
  readonly #keys = byId('keys-body', HTMLElement);
  readonly #keysTab = byId('settings-tab-keys', HTMLButtonElement);
  readonly #touchTab = byId('settings-tab-touch', HTMLButtonElement);
  readonly #pages = new HoloPages(this.dialog);
  readonly #options: SettingsModalOptions;
  #listening: Slot | null = null;

  constructor(options: SettingsModalOptions) {
    this.#options = options;
    percentRange(this.#touchSize, TOUCH_SIZE);
    percentRange(this.#touchOpacity, TOUCH_OPACITY);
    percentRange(this.#dim, BACKGROUND_DIM);
    const form = byId('settings-form', HTMLElement);
    form.addEventListener('input', () => {
      this.#commit();
    });
    form.addEventListener('change', () => {
      this.#commit();
    });
    byId('keys-reset', HTMLButtonElement).addEventListener('click', () => {
      this.#options.change({ ...this.#options.get(), bindings: defaultBindings() });
      this.render();
    });
    this.dialog.addEventListener('keydown', (event) => {
      this.#capture(event);
    });
  }

  #capture(event: KeyboardEvent): void {
    const slot = this.#listening;
    if (slot === null) return;
    event.preventDefault();
    event.stopPropagation();
    this.#listening = null;
    if (event.code !== 'Escape') {
      const s = this.#options.get();
      this.#options.change({ ...s, bindings: rebind(s.bindings, slot, event.code) });
    }
    this.render();
    // The keys were drawn anew: stay on the same one.
    this.#keys.querySelector<HTMLElement>(`[data-slot="${slot.action}-${slot.set}"]`)?.focus();
  }

  #commit(): void {
    const s = this.#options.get();
    const shown = getLocale();
    const chosen = isLocale(this.#locale.value) ? this.#locale.value : shown;
    const relabel = chosen !== shown;
    this.#options.change({
      ...s,
      // Saved only once the player picks another language; until then `pickLocale` decides.
      locale: relabel ? chosen : s.locale,
      musicVolume: Number(this.#music.value) / 100,
      sfxVolume: Number(this.#sfx.value) / 100,
      muted: this.#muted.checked,
      musicMuted: this.#musicMuted.checked,
      reducedMotion: this.#motion.checked,
      backgroundDim: Number(this.#dim.value) / 100,
      cutScenes: this.#cutScenes.checked,
      disableInversion: this.#inversion.checked,
      readableFont: this.#font.checked,
      singleKeyShortcuts: this.#single.checked,
      holdToggle: this.#holdToggle.checked,
      landscapeLock: this.#landscape.checked,
      touchSize: Number(this.#touchSize.value) / 100,
      touchOpacity: Number(this.#touchOpacity.value) / 100,
      leftHanded: this.#leftHanded.checked,
      vibration: this.#vibration.checked,
    });
    if (relabel) this.render();
  }

  render(): void {
    const s = this.#options.get();
    const admin = this.#options.admin();
    const { keys, touch } = this.#options.device;
    this.#pages.offer((tab) => (tab === this.#keysTab ? keys : tab === this.#touchTab ? touch : true));
    this.#single.closest('.holo-row')?.toggleAttribute('hidden', !keys);
    this.#locale.value = getLocale();
    this.#music.value = String(Math.round(s.musicVolume * 100));
    this.#sfx.value = String(Math.round(s.sfxVolume * 100));
    this.#muted.checked = s.muted;
    this.#musicMuted.checked = s.musicMuted;
    this.#motion.checked = s.reducedMotion;
    this.#dim.value = String(Math.round(s.backgroundDim * 100));
    this.#cutScenes.checked = s.cutScenes;
    this.#inversion.checked = s.disableInversion;
    this.#font.checked = s.readableFont;
    this.#single.checked = s.singleKeyShortcuts;
    this.#holdToggle.checked = s.holdToggle;
    this.#landscape.checked = s.landscapeLock;
    this.#touchSize.value = String(Math.round(s.touchSize * 100));
    this.#touchOpacity.value = String(Math.round(s.touchOpacity * 100));
    this.#leftHanded.checked = s.leftHanded;
    this.#vibration.checked = s.vibration;
    this.#keys.replaceChildren();
    for (const action of ACTIONS) {
      if (ADMIN_ACTIONS.has(action) && !admin) continue;
      const row = make('tr');
      const th = make('th', t(`action.${action}`));
      th.scope = 'row';
      row.append(th);
      if (SINGLE_KEY_ACTIONS.has(action)) {
        const cell = this.#slotCell(action, 0, s.bindings[action][0]);
        cell.colSpan = KEY_SETS;
        row.append(cell);
      } else {
        for (let set = 0; set < KEY_SETS; set++) row.append(this.#slotCell(action, set, s.bindings[action][set] ?? ''));
      }
      this.#keys.append(row);
    }
  }

  #slotCell(action: Action, set: number, code: string): HTMLTableCellElement {
    const cell = make('td');
    const listening = this.#listening?.action === action && this.#listening.set === set;
    const label = listening ? t('settings.pressKey') : code === '' ? t('settings.unbound') : code;
    const button = make('button', label, 'key-slot');
    button.type = 'button';
    button.dataset['slot'] = `${action}-${set}`;
    button.toggleAttribute('data-listening', listening);
    // WCAG 2.5.3: the accessible name starts with the visible text.
    const show = (text: string): void => {
      setText(button, text);
      button.setAttribute('aria-label', t('settings.rebindSlot', { key: text, action: t(`action.${action}`), set: set + 1 }));
    };
    show(label);
    button.addEventListener('click', () => {
      for (const other of this.#keys.querySelectorAll('[data-listening]')) other.removeAttribute('data-listening');
      button.dataset['listening'] = '';
      this.#listening = { action, set };
      show(t('settings.pressKey'));
    });
    cell.append(button);
    return cell;
  }
}
