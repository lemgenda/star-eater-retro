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
