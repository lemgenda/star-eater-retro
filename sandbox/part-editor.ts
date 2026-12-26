/**
 * The part editor of the sandbox: moves the parts of the ship on show and
 * changes which lies over which. It changes the art only; the points where
 * shots start have their own controls.
 */
import { DEFAULT_PART_LAYOUT, isDefaultLayout, MOVABLE_SHIP_PARTS, PART_LAYOUT_KEYS, PART_REACH, SHIP_PARTS, type PartLayout, type PartLayoutKey, type ShipPart } from '../shared/ship-part-layout.ts';
import { partLayoutOf } from '../shared/ship-appearance.ts';

const PART_NAMES: Readonly<Record<ShipPart, string>> = {
  engine: 'Engine', beamWeapon: 'Beam weapon', hull: 'Hull', projectileWeapon: 'Guns', ionCore: 'Ion core',
};
const SHIP_NAMES: Readonly<Record<PartLayoutKey, string>> = {
  retro: 'all ships of Retro', modern: 'all ships of Modern',
  comet: 'Comet', hunter: 'Hunter', shadow: 'Shadow', striker: 'Striker', thunder: 'Thunder', santa: 'Santa',
};
const AXES = [['x', 'to the nose'], ['y', 'to the right']] as const;
const STEP = 0.01;

export type PartLayouts = Record<PartLayoutKey, PartLayout>;

/** The layouts of the game, one for each ship. */
export const gamePartLayouts = (): PartLayouts => Object.fromEntries(PART_LAYOUT_KEYS.map((key) => [key, partLayoutOf(key)])) as PartLayouts;

/** `part` one place further back (-1) or forward (1). */
export function movedInOrder(layout: PartLayout, part: ShipPart, by: -1 | 1): PartLayout {
  const order = [...layout.order];
  const from = order.indexOf(part);
  const other = order[from + by];
  if (other === undefined) return layout;
  order[from + by] = part;
  order[from] = other;
  return { ...layout, order };
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ''): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag);
  made.className = className;
  made.textContent = text;
  return made;
}

export class PartEditor {
  readonly #layouts = gamePartLayouts();
  readonly #title = element('div', 'part-ship');
  readonly #sliders = new Map<string, { readonly input: HTMLInputElement; readonly value: HTMLElement }>();
  readonly #order = element('ol', 'part-order');
  readonly #changed: () => void;
  #ship: PartLayoutKey = 'retro';

  constructor(host: HTMLElement, changed: () => void) {
    this.#changed = changed;
    const reset = element('button', 'btn sec', 'Reset the Parts of This Ship');
    reset.type = 'button';
    reset.id = 'resetPartsBtn';
    reset.addEventListener('click', () => { this.#set(DEFAULT_PART_LAYOUT); });
    host.append(
      this.#title,
      ...MOVABLE_SHIP_PARTS.flatMap((part) => AXES.map(([axis, way]) => this.#slider(part, axis, way))),
      element('div', 'part-ship', 'Order, from the back to the front'),
      this.#order,
      reset,
    );
    this.#render();
  }

  get layouts(): Readonly<PartLayouts> {
    return this.#layouts;
  }

  /** The layout of the ship on show. */
  get current(): PartLayout {
    return this.#layouts[this.#ship];
  }

  /** Shows another ship; nothing happens while it is the same one. */
  show(ship: PartLayoutKey): void {
    if (ship === this.#ship) return;
    this.#ship = ship;
    this.#render();
  }

  /** Takes layouts from a file or a session; ships it does not name stay as they are. */
  apply(layouts: Partial<PartLayouts>): void {
    Object.assign(this.#layouts, layouts);
    this.#render();
  }

  #set(layout: PartLayout): void {
    this.#layouts[this.#ship] = layout;
    this.#render();
    this.#changed();
  }

  #slider(part: (typeof MOVABLE_SHIP_PARTS)[number], axis: 'x' | 'y', way: string): HTMLElement {
    const row = element('div', 'row');
    const input = element('input', '');
    input.id = `part-${part}-${axis}`;
    Object.assign(input, { type: 'range', min: String(-PART_REACH), max: String(PART_REACH), step: String(STEP) });
    const label = element('label', '', `${PART_NAMES[part]} ${way}`);
    label.htmlFor = input.id;
    const value = element('span', 'val');
    input.addEventListener('input', () => {
      const { offsets } = this.current;
      this.#set({ ...this.current, offsets: { ...offsets, [part]: { ...offsets[part], [axis]: Number(input.value) } } });
    });
    this.#sliders.set(input.id, { input, value });
    row.append(label, input, value);
    return row;
  }

  #render(): void {
    const { current } = this;
    this.#title.textContent = `Parts of ${SHIP_NAMES[this.#ship]}${isDefaultLayout(current) ? '' : ' (changed)'}`;
    for (const part of MOVABLE_SHIP_PARTS) {
      for (const [axis] of AXES) {
        const slider = this.#sliders.get(`part-${part}-${axis}`);
        if (slider === undefined) continue;
        slider.input.value = String(current.offsets[part][axis]);
        slider.value.textContent = current.offsets[part][axis].toFixed(2);
      }
    }
    const focused = document.activeElement?.id ?? '';
    this.#order.replaceChildren(...current.order.map((part, at) => {
      const row = element('li', 'row');
      const move = (by: -1 | 1, sign: string, way: string): HTMLButtonElement => {
        const button = element('button', 'mini-btn', sign);
        button.type = 'button';
        button.id = `part-${part}-${by === 1 ? 'front' : 'back'}`;
        button.setAttribute('aria-label', `${PART_NAMES[part]} further to the ${way}`);
        button.disabled = at + by < 0 || at + by >= SHIP_PARTS.length;
        button.addEventListener('click', () => { this.#set(movedInOrder(this.current, part, by)); });
        return button;
      };
      row.append(element('span', 'part-name', PART_NAMES[part]), move(-1, 'Back', 'back'), move(1, 'Front', 'front'));
      return row;
    }));
    // The list is new, so the button that was pressed gets the focus back.
    if (focused.startsWith('part-')) document.getElementById(focused)?.focus();
  }
}
