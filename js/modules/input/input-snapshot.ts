/** Merges keyboard, touch and gamepad into one snapshot per tick. */
import type { InputSnapshot } from '../world/types.ts';
import type { KeyboardInput } from './keyboard-input.ts';
import type { TouchInput } from './touch-input.ts';

const PAD_DEAD_ZONE = 0.2;
const BUTTON_A = 0;
const BUTTON_B = 1;
const BUTTON_X = 2;
const BUTTON_Y = 3;
const BUTTON_LEFT_TRIGGER = 6;
const BUTTON_RIGHT_TRIGGER = 7;
const BUTTON_START = 9;

/** Not every browser has gamepads, and some offer them on secure pages only. */
export const connectedPads = (from: Partial<Pick<Navigator, 'getGamepads'>>): readonly (Gamepad | null)[] => from.getGamepads?.() ?? [];

export class GamepadInput {
  #prev = new Set<number>();
  #move = { x: 0, y: 0 };
  #pressed = new Set<number>();

  /** Poll once per animation frame. */
  poll(pads: readonly (Gamepad | null)[]): void {
    const pad = pads.find((p) => p?.connected === true) ?? null;
    if (pad === null) {
      this.#move = { x: 0, y: 0 };
      this.#prev.clear();
      return;
    }
    const x = pad.axes[0] ?? 0;
    const y = pad.axes[1] ?? 0;
    this.#move = Math.hypot(x, y) < PAD_DEAD_ZONE ? { x: 0, y: 0 } : { x, y };
    const now = new Set<number>();
    pad.buttons.forEach((b, i) => {
      if (b.pressed) now.add(i);
    });
    for (const i of now) if (!this.#prev.has(i)) this.#pressed.add(i);
    this.#prev = now;
  }

  get move(): { x: number; y: number } {
    return this.#move;
  }

  /** Whether a button is down this frame. */
  held(button: number): boolean {
    return this.#prev.has(button);
  }

  take(button: number): boolean {
    return this.#pressed.delete(button);
  }

  /** Whether any button was pressed; forgets them all. */
  takeAny(): boolean {
    const any = this.#pressed.size > 0;
    this.#pressed.clear();
    return any;
  }

  takePause(): boolean {
    return this.take(BUTTON_START);
  }
}

export function readSnapshot(keyboard: KeyboardInput, touch: TouchInput | null, pad: GamepadInput): InputSnapshot {
  let x = 0;
  let y = 0;
  const sources = [touch?.move ?? { x: 0, y: 0 }, pad.move];
  for (const s of sources) {
    if (s.x !== 0 || s.y !== 0) {
      x = s.x;
      y = s.y;
    }
  }
  const shield = keyboard.takeEdge('shield') || (touch?.takeShield() ?? false) || pad.take(BUTTON_A);
  const ion = keyboard.takeEdge('ion') || (touch?.takeIon() ?? false) || pad.take(BUTTON_B);
  const fire =
    keyboard.held('fire') || (touch?.fireHeld ?? false) || pad.held(BUTTON_X) || pad.held(BUTTON_RIGHT_TRIGGER);
  const beam = keyboard.held('beam') || (touch?.beamHeld ?? false) || pad.held(BUTTON_Y) || pad.held(BUTTON_LEFT_TRIGGER);
  const turnX = (keyboard.held('right') ? 1 : 0) - (keyboard.held('left') ? 1 : 0);
  const thrustHeld = keyboard.held('up');
  const brakeHeld = keyboard.held('down');
  return { moveX: x, moveY: y, turnX, thrustHeld, brakeHeld, shieldPressed: shield, ionPressed: ion, fireHeld: fire, beamHeld: beam };
}
