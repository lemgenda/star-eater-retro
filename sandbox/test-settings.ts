/** Keeps the settings of a test (bots, obstacles, HUD, scene) in this browser, beside the ones of the ship. */
import { z } from 'zod';
import { errorContext, logger } from '../js/modules/core/logger.ts';

export const TEST_SETTINGS_KEY = 'star-eater-sandbox-test-settings-v1';
const savedSchema = z.record(z.string(), z.union([z.string(), z.boolean()]));

type Control = HTMLInputElement | HTMLSelectElement;
const ticks = (control: Control): control is HTMLInputElement => control instanceof HTMLInputElement && control.type === 'checkbox';

export class TestSettings {
  readonly #controls: readonly Control[];
  readonly #store: Storage;

  /** Puts the saved settings of the controls in `hosts` into them at once. */
  constructor(hosts: readonly HTMLElement[], store: Storage) {
    this.#controls = hosts.flatMap((host) => [...host.querySelectorAll<Control>('input[id], select[id]')]);
    this.#store = store;
    const saved = this.#read();
    for (const control of this.#controls) {
      const value = saved[control.id];
      if (value !== undefined) this.#put(control, value);
    }
    for (const host of hosts) {
      host.addEventListener('input', () => {
        this.save();
      });
    }
  }

  save(): void {
    try {
      this.#store.setItem(TEST_SETTINGS_KEY, JSON.stringify(Object.fromEntries(this.#controls.map((control) => [control.id, ticks(control) ? control.checked : control.value]))));
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      logger.warning('sandbox.testSettingsNotSaved', errorContext(error));
    }
  }

  /** Back to what the page opens with, and nothing saved. */
  reset(): void {
    for (const control of this.#controls) {
      if (ticks(control)) this.#put(control, control.defaultChecked);
      else if (control instanceof HTMLInputElement) this.#put(control, control.defaultValue);
      else this.#put(control, ([...control.options].find(({ defaultSelected }) => defaultSelected) ?? control.options[0])?.value ?? '');
      control.dispatchEvent(new Event('input', { bubbles: true }));
      control.dispatchEvent(new Event('change', { bubbles: true }));
    }
    this.#store.removeItem(TEST_SETTINGS_KEY);
  }

  #put(control: Control, value: string | boolean): void {
    if (typeof value === 'boolean') {
      if (ticks(control)) control.checked = value;
      return;
    }
    // A choice that is gone leaves the list as it is.
    if (control instanceof HTMLSelectElement && ![...control.options].some((option) => option.value === value)) return;
    control.value = value;
    const shown = document.getElementById(`val-${control.id}`);
    if (shown !== null) shown.textContent = control.value;
  }

  #read(): z.infer<typeof savedSchema> {
    const text = this.#store.getItem(TEST_SETTINGS_KEY);
    if (text === null) return {};
    try {
      return savedSchema.parse(JSON.parse(text));
    } catch (error) {
      if (!(error instanceof SyntaxError) && !(error instanceof z.ZodError)) throw error;
      logger.warning('sandbox.testSettingsUnreadable', errorContext(error));
      return {};
    }
  }
}
