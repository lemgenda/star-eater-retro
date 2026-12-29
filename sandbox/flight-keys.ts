/**
 * The keys of the sandbox ship, on the keyboard and as buttons over the arena.
 * A button holds its key down for as long as it is pressed, so the ship flies
 * by touch as well.
 */
const KEYS = [
  { code: 'KeyA', key: 'A', label: 'Turn left' },
  { code: 'KeyD', key: 'D', label: 'Turn right' },
  { code: 'KeyW', key: 'W', label: 'Thrust' },
  { code: 'KeyS', key: 'S', label: 'Brake' },
  { code: 'Space', key: 'Space', label: 'Fire' },
  { code: 'AltLeft', key: 'Alt', label: 'Beam' },
  { code: 'KeyQ', key: 'Q', label: 'Shield' },
  { code: 'KeyE', key: 'E', label: 'Ion pulse' },
] as const;

export interface FlightKeyOptions {
  readonly press: (code: string) => void;
  readonly release: (code: string) => void;
}

export function flightKeyButtons(host: HTMLElement, { press, release }: FlightKeyOptions): void {
  for (const { code, key, label } of KEYS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'flight-key';
    const cap = document.createElement('kbd');
    cap.textContent = key;
    button.append(cap, ` ${label}`);
    button.addEventListener('pointerdown', (event) => {
      // The arena keeps the keyboard, and a finger that slides off still counts.
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      press(code);
    });
    button.addEventListener('lostpointercapture', () => {
      release(code);
    });
    button.addEventListener('contextmenu', (event) => {
      event.preventDefault();
    });
    // Enter on a focused button, and a screen reader: a short press.
    button.addEventListener('click', (event) => {
      if (event.detail !== 0) return;
      press(code);
      setTimeout(() => {
        release(code);
      }, 200);
    });
    host.append(button);
  }
}

/** Keys that work a control which has the focus; null when it needs all of them. */
function ownKeys(target: EventTarget | null): readonly string[] | null {
  if (target instanceof HTMLButtonElement) return ['Space', 'Enter'];
  // A letter chooses in a list.
  if (target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement) return null;
  if (!(target instanceof HTMLInputElement)) return [];
  if (target.type === 'range') return ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  return target.type === 'checkbox' || target.type === 'color' ? ['Space', 'Enter'] : null;
}

/** Keys that would scroll the page or open the menu of the browser. */
const KEPT_FROM_PAGE = ['AltLeft', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

/** Flies the ship by keyboard, without taking the keys of a control in use. */
export function connectFlightKeys(target: Window, { press, release }: FlightKeyOptions, signal?: AbortSignal): void {
  const held = new Set<string>();
  const options = signal === undefined ? {} : { signal };
  target.addEventListener('keydown', (event) => {
    const own = ownKeys(event.target);
    if (own === null || own.includes(event.code)) return;
    if (KEPT_FROM_PAGE.includes(event.code)) event.preventDefault();
    held.add(event.code);
    press(event.code);
  }, options);
  target.addEventListener('keyup', ({ code }) => {
    held.delete(code);
    release(code);
  }, options);
  // Another window gets the end of the press, so a held key would never end.
  target.addEventListener('blur', () => {
    for (const code of held) release(code);
    held.clear();
  }, options);
}
