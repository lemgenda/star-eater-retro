/**
 * Rows that are there only while their setting does something. `data-when` on a
 * row or a group names what it needs: `visualStyle=3d`, `hudMode=campaign|endless`,
 * `zeroG=on`; several needs, parted by spaces, must all be met.
 */
import { byId } from '../js/modules/ui/dom.ts';

function meets(need: string): boolean {
  const [id = '', wanted = ''] = need.split('=');
  const control = byId(id, HTMLElement);
  const value = control instanceof HTMLInputElement && control.type === 'checkbox' ? (control.checked ? 'on' : 'off') : (control as HTMLInputElement | HTMLSelectElement).value;
  return wanted.split('|').includes(value);
}

export class FittingRows {
  readonly #rows: readonly HTMLElement[];

  constructor(host: HTMLElement) {
    this.#rows = [...host.querySelectorAll<HTMLElement>('[data-when]')];
    host.addEventListener('change', () => {
      this.update();
    });
    this.update();
  }

  /** After settings changed without the user: a file, a reset, a key. */
  update(): void {
    for (const row of this.#rows) {
      const hidden = !(row.dataset['when'] ?? '').split(' ').every(meets);
      if (row.hidden !== hidden) row.hidden = hidden;
    }
  }
}
