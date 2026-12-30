/**
 * Shows the cockpit of the active style and keeps every button of the start
 * screen on its place in it. The buttons are real page elements in reading
 * order; this file only moves them and paints what is behind. It follows the
 * size of the window, the style of the page and buttons that come and go with
 * the account.
 */
import type { VisualStyleId } from '../../../../shared/visual-styles.ts';
import { make } from '../dom.ts';
import { RETRO_ICONS } from '../retro-icons.ts';
import { CONSOLE_GROUPS, cockpitScene, glassOf, onSurface, type Box, type CockpitScene, type ConsoleGroup, type Spot } from './cockpit-layout.ts';
import { showLogo } from './cockpit-logo.ts';
import { modernCockpit, pathOf, svg } from './cockpit-modern.ts';
import { paintRetroCockpit } from './cockpit-retro.ts';
import { SIDE_GLASS, type SideScreen } from './cockpit-shapes.ts';
import { styleNow, viewNow } from './cockpit-style.ts';
import { retroButton, retroSwitch } from './retro-console.ts';

/** The text of a side screen before it is fitted into the picture, in pixels. */
const SIDE_TEXT = { width: 360, height: 310, retroWidth: 250, retroHeight: 190 } as const;
const FILLER_LAMPS = ['green', 'blue', 'amber'] as const;

const isGroup = (value: string | undefined): value is ConsoleGroup => (CONSOLE_GROUPS as readonly string[]).includes(value ?? '');
const isIcon = (name: string): name is keyof typeof RETRO_ICONS => Object.hasOwn(RETRO_ICONS, name);
const px = (value: number): string => `${String(Math.round(value * 100) / 100)}px`;

function putBox(node: HTMLElement, box: Box): void {
  Object.assign(node.style, { left: px(box.left), top: px(box.top), width: px(box.width), height: px(box.height) });
}

function putSpot(node: HTMLElement, spot: Spot): void {
  Object.assign(node.style, { left: px(spot.x), top: px(spot.y), width: px(spot.size), height: px(spot.size) });
  node.style.setProperty('--turn', `${spot.turn.toFixed(2)}deg`);
}

export class CockpitView {
  readonly #root: HTMLElement;
  readonly #picture: HTMLElement;
  readonly #canvas = document.createElement('canvas');
  readonly #lights = svg('svg', { class: 'cockpit-lights' });
  readonly #filler = make('div', undefined, 'console-filler');
  readonly #buttons = new Map<ConsoleGroup, HTMLElement[]>();
  readonly #toggles: HTMLElement[] = [];
  #vector: SVGElement | null = null;
  #lit: SideScreen | null = null;
  #scene: CockpitScene | null = null;

  constructor(root: HTMLElement) {
    this.#root = root;
    this.#picture = this.#part('.cockpit-picture');
    this.#canvas.className = 'cockpit-pixels';
    this.#picture.append(this.#canvas, this.#lights);
    for (const group of root.querySelectorAll<HTMLElement>('[data-console]')) {
      const name = group.dataset['console'];
      if (!isGroup(name)) throw new Error(`Unknown part of the console: "${name ?? ''}"`);
      this.#buttons.set(name, [...group.querySelectorAll<HTMLElement>('.console-button')]);
    }
    this.#dress();
    this.#follow();
    this.layOut();
  }

  /** Light the side screen whose page is open; null for neither. */
  light(side: SideScreen | null): void {
    if (this.#lit === side) return;
    this.#lit = side;
    for (const screen of this.#sides()) screen.toggleAttribute('data-lit', screen.dataset['side'] === side);
    this.#paint();
  }

  layOut(): void {
    const style = styleNow();
    this.#scene = cockpitScene(viewNow(style), style);
    this.#root.dataset['view'] = this.#scene === null ? 'list' : this.#scene.phone ? 'phone' : 'desk';
    if (this.#scene === null) this.#release();
    else this.#place(this.#scene, style);
    this.#paint();
  }

  #part(selector: string): HTMLElement {
    const node = this.#root.querySelector<HTMLElement>(selector);
    if (node === null) throw new Error(`The start screen has no ${selector}`);
    return node;
  }

  #sides(): NodeListOf<HTMLElement> {
    return this.#root.querySelectorAll<HTMLElement>('[data-side]');
  }

  /** What only this file knows: pixel faces, the switches and the lamps for show. */
  #dress(): void {
    for (const button of [...this.#buttons.values()].flat()) {
      button.prepend(this.#pixels(button));
    }
    for (const mode of this.#buttons.get('modes') ?? []) {
      const on = mode.getAttribute('aria-disabled') !== 'true';
      this.#toggles.push(this.#toggle(on));
    }
    this.#picture.append(...this.#toggles, this.#filler);
  }

  #pixels(button: HTMLElement): HTMLCanvasElement {
    const icon = button.dataset['icon'] ?? '';
    if (!isIcon(icon)) throw new Error(`No Retro icon for the button "${icon}"`);
    return retroButton(icon, button.dataset['tone'] === 'gold' ? 'gold' : 'blue', button.getAttribute('aria-disabled') === 'true');
  }

  /** A mode opened or closed for this account: its button and the switch below it follow. */
  #redress(): void {
    for (const [order, mode] of (this.#buttons.get('modes') ?? []).entries()) {
      const toggle = this.#toggles[order];
      const on = mode.getAttribute('aria-disabled') !== 'true';
      if (toggle === undefined || toggle.dataset['on'] === String(on)) continue;
      toggle.dataset['on'] = String(on);
      toggle.replaceChildren(retroSwitch(on));
      mode.querySelector('.console-pixels')?.replaceWith(this.#pixels(mode));
    }
  }

  #toggle(on: boolean): HTMLElement {
    const node = make('span', undefined, 'console-toggle');
    node.dataset['on'] = String(on);
    node.append(retroSwitch(on));
    return node;
  }

  #follow(): void {
    window.addEventListener('resize', () => {
      if (this.#shown) this.layOut();
    });
    const opened = new MutationObserver(() => {
      this.#redress();
    });
    for (const mode of this.#buttons.get('modes') ?? []) opened.observe(mode, { attributes: true, attributeFilter: ['aria-disabled'] });
    const again = new MutationObserver(() => {
      if (this.#shown) this.layOut();
    });
    again.observe(document.body, { attributes: true, attributeFilter: ['data-style'] });
    again.observe(this.#root, { attributes: true, attributeFilter: ['open'] });
    for (const button of [...this.#buttons.values()].flat()) again.observe(button, { attributes: true, attributeFilter: ['hidden'] });
  }

  get #shown(): boolean {
    return this.#root.hasAttribute('open');
  }

  /** The plain list: nothing has a place of its own. */
  #release(): void {
    const placed = [...this.#buttons.values()].flat();
    for (const node of [...placed, ...this.#sides(), this.#part('.start-window'), this.#part('.cockpit-plate'), this.#part('.cockpit-logo')]) node.removeAttribute('style');
  }

  #place(scene: CockpitScene, style: VisualStyleId): void {
    const plate = this.#part('.cockpit-plate');
    putBox(plate, scene.plate);
    showLogo(plate, 'plate', style);
    const logo = this.#part('.cockpit-logo');
    putBox(logo, scene.logo);
    showLogo(logo, 'square', style);
    const { startWindow } = scene;
    const holo = this.#part('.start-window');
    putBox(holo, startWindow);
    holo.style.setProperty('zoom', String(startWindow.zoom));
    for (const [group, buttons] of this.#buttons) {
      // Without the profile, the player row closes up to the left; every other button keeps its place.
      const shown = group === 'player' ? buttons.filter((button) => !button.hidden) : buttons;
      for (const [order, button] of shown.entries()) putSpot(button, scene.spot(group, order));
    }
    for (const [order, toggle] of this.#toggles.entries()) putSpot(toggle, scene.toggle(order));
    this.#fill(scene, style);
    for (const screen of this.#sides()) {
      const corners = scene.side(screen.dataset['side'] === 'map' ? 'map' : 'pilot');
      screen.toggleAttribute('data-out', corners === null);
      if (corners === null) continue;
      const retro = style === 'retro';
      screen.style.transform = onSurface(retro ? SIDE_TEXT.retroWidth : SIDE_TEXT.width, retro ? SIDE_TEXT.retroHeight : SIDE_TEXT.height, corners);
    }
  }

  /** Lamps and switches for show, from the last button of the player to the end of the modes. */
  #fill(scene: CockpitScene, style: VisualStyleId): void {
    const row = (this.#buttons.get('player') ?? []).filter((button) => !button.hidden).length;
    const last = scene.spot('player', Math.max(0, row - 1));
    const end = scene.spot('modes', (this.#buttons.get('modes') ?? []).length - 1);
    const left = last.x + last.size / 2 + (scene.phone ? 22 : 14 * scene.scale);
    const box = { left, top: last.y - last.size / 2, width: end.x + end.size / 2 - left, height: last.size };
    putBox(this.#filler, box);
    // In units of a panel that is 84 high.
    const units = (box.width / box.height) * 84;
    const switches = Math.max(2, Math.floor((units - 68) / 34) + 1);
    const lamps = 5 + Math.max(0, switches - 3) * 2;
    const key = `${style} ${String(switches)}`;
    if (this.#filler.dataset['key'] === key) return;
    this.#filler.dataset['key'] = key;
    const lampRow = make('div', undefined, 'filler-lamps');
    lampRow.append(...Array.from({ length: lamps }, (_, i) => {
      const lamp = make('span');
      lamp.dataset['lamp'] = i >= lamps * 0.6 ? 'off' : (FILLER_LAMPS[i % FILLER_LAMPS.length] ?? 'off');
      return lamp;
    }));
    const switchRow = make('div', undefined, 'filler-switches');
    switchRow.append(...Array.from({ length: switches }, (_, i) => this.#toggle(i % 2 === 0)));
    this.#filler.replaceChildren(lampRow, switchRow);
  }

  #paint(): void {
    const scene = this.#scene;
    if (scene === null) return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const style = styleNow();
    this.#picture.style.setProperty('--picture-at', `${px(scene.picture.left)} ${px(scene.picture.top)}`);
    this.#picture.style.setProperty('--picture-size', `${px(scene.picture.width)} ${px(scene.picture.height)}`);
    if (style === 'modern') {
      this.#vector ??= modernCockpit();
      if (!this.#vector.isConnected) this.#picture.prepend(this.#vector);
      Object.assign(this.#vector.style, { left: px(scene.picture.left), top: px(scene.picture.top), width: px(scene.picture.width), height: px(scene.picture.height) });
    }
    if (style === 'retro') {
      const pixel = scene.phone ? 2 : Math.max(2, Math.round(3 * scene.scale));
      const view = {
        width: Math.ceil(width / pixel),
        height: Math.ceil(height / pixel),
        place: ([x, y]: readonly [number, number]) => {
          const [sx, sy] = scene.place([x, y]);
          return [sx / pixel, sy / pixel] as const;
        },
      };
      paintRetroCockpit(this.#canvas, view, this.#lit);
      Object.assign(this.#canvas.style, { width: px(view.width * pixel), height: px(view.height * pixel) });
      return;
    }
    this.#lights.setAttribute('viewBox', `0 0 ${String(width)} ${String(height)}`);
    this.#lights.replaceChildren(...(Object.keys(SIDE_GLASS) as SideScreen[]).flatMap((side) => {
      const d = `${pathOf(glassOf(scene, side))}Z`;
      const lit = side === this.#lit ? 'yes' : 'no';
      return [svg('path', { d, class: 'cockpit-glow', 'data-of': side, 'data-lit': lit }), svg('path', { d, class: 'cockpit-glass', 'data-of': side, 'data-lit': lit })];
    }));
  }
}
