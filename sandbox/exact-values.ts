/**
 * Sliders that keep the value of a file. A slider has coarse steps, a file may
 * not: the value of the file counts until the slider is moved, so looking at a
 * setting never rounds it. The number beside a slider is `val-<id>`.
 */
import { byId } from '../js/modules/ui/dom.ts';

export class ExactValues {
  readonly #kept = new Map<string, { readonly shown: string; readonly exact: number }>();

  show(id: string, shown: number, exact: number): void {
    const control = byId(id, HTMLInputElement);
    control.value = String(shown);
    this.#kept.set(id, { shown: control.value, exact });
    byId(`val-${id}`, HTMLElement).textContent = control.value;
  }

  read(id: string, fromSlider: (value: string) => number = Number): number {
    const { value } = byId(id, HTMLInputElement);
    const kept = this.#kept.get(id);
    return kept?.shown === value ? kept.exact : fromSlider(value);
  }
}
