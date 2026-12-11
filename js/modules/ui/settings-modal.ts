/** Settings form: audio, accessibility, language and key remapping. */
import { ACTIONS, DEFAULT_BINDINGS, type Action, type Settings } from '../persistence/settings.ts';
import { byId, make, setText } from './dom.ts';
import { t } from './i18n.ts';

export interface SettingsModalOptions {
  get(): Settings;
  change(next: Settings): void;
}

export class SettingsModal {
  readonly dialog = byId('dlg-settings', HTMLDialogElement);
  readonly #locale = byId('set-locale', HTMLSelectElement);
  readonly #music = byId('set-music', HTMLInputElement);
  readonly #sfx = byId('set-sfx', HTMLInputElement);
  readonly #muted = byId('set-muted', HTMLInputElement);
  readonly #motion = byId('set-motion', HTMLInputElement);
  readonly #inversion = byId('set-inversion', HTMLInputElement);
  readonly #font = byId('set-font', HTMLInputElement);
  readonly #single = byId('set-single', HTMLInputElement);
  readonly #holdToggle = byId('set-hold-toggle', HTMLInputElement);
  readonly #keys = byId('keys-body', HTMLElement);
  readonly #options: SettingsModalOptions;
  #listening: Action | null = null;

  constructor(options: SettingsModalOptions) {
    this.#options = options;
    const form = byId('settings-form', HTMLFormElement);
    form.addEventListener('input', () => {
      this.#commit();
    });
    form.addEventListener('change', () => {
      this.#commit();
    });
    byId('keys-reset', HTMLButtonElement).addEventListener('click', () => {
      const s = this.#options.get();
      this.#options.change({ ...s, bindings: Object.fromEntries(ACTIONS.map((a) => [a, [...DEFAULT_BINDINGS[a]]])) as Settings['bindings'] });
      this.render();
    });
    this.dialog.addEventListener('keydown', (event) => {
      this.#capture(event);
    });
  }

  #capture(event: KeyboardEvent): void {
    const action = this.#listening;
    if (action === null) return;
    event.preventDefault();
    event.stopPropagation();
    this.#listening = null;
    if (event.code !== 'Escape') {
      const s = this.#options.get();
      const bindings = { ...s.bindings };
      for (const a of ACTIONS) bindings[a] = bindings[a].filter((c) => c !== event.code);
      bindings[action] = [event.code, ...bindings[action].slice(0, 1)];
      this.#options.change({ ...s, bindings });
    }
    this.render();
  }

  #commit(): void {
    const s = this.#options.get();
    const locale = this.#locale.value === 'hr' ? 'hr' : 'en';
    const relabel = locale !== (s.locale ?? 'en');
    this.#options.change({
      ...s,
      locale,
      musicVolume: Number(this.#music.value) / 100,
      sfxVolume: Number(this.#sfx.value) / 100,
      muted: this.#muted.checked,
      reducedMotion: this.#motion.checked,
      disableInversion: this.#inversion.checked,
      readableFont: this.#font.checked,
      singleKeyShortcuts: this.#single.checked,
      holdToggle: this.#holdToggle.checked,
    });
    if (relabel) this.render();
  }

  render(): void {
    const s = this.#options.get();
    this.#locale.value = s.locale ?? 'en';
    this.#music.value = String(Math.round(s.musicVolume * 100));
    this.#sfx.value = String(Math.round(s.sfxVolume * 100));
    this.#muted.checked = s.muted;
    this.#motion.checked = s.reducedMotion;
    this.#inversion.checked = s.disableInversion;
    this.#font.checked = s.readableFont;
    this.#single.checked = s.singleKeyShortcuts;
    this.#holdToggle.checked = s.holdToggle;
    this.#keys.replaceChildren();
    for (const action of ACTIONS) {
      const row = make('tr');
      const th = make('th', t(`action.${action}`));
      th.scope = 'row';
      const keys = make('td');
      for (const code of s.bindings[action]) keys.append(make('span', code, 'key-code'), ' ');
      const cell = make('td');
      const button = make('button', this.#listening === action ? t('settings.pressKey') : t('settings.rebind'), 'button button-small');
      button.type = 'button';
      button.setAttribute('aria-label', `${t('settings.rebind')}: ${t(`action.${action}`)}`);
      button.addEventListener('click', () => {
        this.#listening = action;
        setText(button, t('settings.pressKey'));
      });
      cell.append(button);
      row.append(th, keys, cell);
      this.#keys.append(row);
    }
  }
}
