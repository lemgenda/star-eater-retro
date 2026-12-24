/**
 * Touch source: a joystick that stands wherever the thumb lands, two power
 * buttons and held fire and beam buttons (guide 8.2). Every button acts when
 * the finger lands: browsers send no click for a second finger, and one thumb
 * is always on the stick.
 */
const DEAD_ZONE = 0.15;
/** Finger travel for full speed, in pixels at the normal control size. */
const STICK_RADIUS = 60;

export interface TouchElements {
  /** Where a thumb may land to steer. */
  readonly zone: HTMLElement;
  readonly stick: HTMLElement;
  readonly knob: HTMLElement;
  readonly shield: HTMLButtonElement;
  readonly ion: HTMLButtonElement;
  readonly fire: HTMLButtonElement;
  readonly beam: HTMLButtonElement;
}

/** A button that counts as held while its pointer is down. */
class HeldButton {
  #pointer: number | null = null;

  constructor(el: HTMLButtonElement) {
    el.addEventListener('pointerdown', (event) => {
      this.#pointer = event.pointerId;
      el.setPointerCapture(event.pointerId);
    });
    const release = (event: PointerEvent): void => {
      if (event.pointerId === this.#pointer) this.#pointer = null;
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
  }

  get held(): boolean {
    return this.#pointer !== null;
  }
}

/** Runs `press` when a finger lands, and for a click made without a pointer (keyboard, switch access). */
function onPress(el: HTMLButtonElement, press: () => void): void {
  el.addEventListener('pointerdown', press);
  el.addEventListener('click', (event) => {
    if (event.detail === 0) press();
  });
}

export class TouchInput {
  #pointer: number | null = null;
  /** Where the thumb landed: the middle of the stick until it lifts. */
  #origin = { x: 0, y: 0 };
  #placing: number | null = null;
  #move = { x: 0, y: 0 };
  #shield = false;
  #ion = false;
  readonly #fire: HeldButton;
  readonly #beam: HeldButton;
  readonly #els: TouchElements;
  readonly #scale: () => number;

  /** `scale`: the size of the controls the player chose, 1 for normal. */
  constructor(els: TouchElements, scale: () => number = () => 1) {
    this.#els = els;
    this.#scale = scale;
    els.zone.addEventListener('pointerdown', this.#onDown);
    els.zone.addEventListener('pointermove', this.#onMove);
    els.zone.addEventListener('pointerup', this.#onUp);
    els.zone.addEventListener('pointercancel', this.#onUp);
    onPress(els.shield, () => {
      this.#shield = true;
    });
    onPress(els.ion, () => {
      this.#ion = true;
    });
    this.#fire = new HeldButton(els.fire);
    this.#beam = new HeldButton(els.beam);
    // A long press belongs to the game, not to the browser's menu.
    for (const el of [els.zone, els.shield, els.ion, els.fire, els.beam]) {
      el.addEventListener('contextmenu', (event) => {
        event.preventDefault();
      });
    }
  }

  /** Whether the fire button is held down. */
  get fireHeld(): boolean {
    return this.#fire.held;
  }

  /** Whether the beam button is held down. */
  get beamHeld(): boolean {
    return this.#beam.held;
  }

  readonly #onDown = (event: PointerEvent): void => {
    if (this.#pointer !== null) return;
    this.#pointer = event.pointerId;
    this.#origin = { x: event.clientX, y: event.clientY };
    this.#els.zone.setPointerCapture(event.pointerId);
    this.#place();
  };

  /** Draw the stick around the thumb in the next frame: measuring here would force a layout in the handler. */
  #place(): void {
    this.#placing = window.requestAnimationFrame(() => {
      this.#placing = null;
      const rest = this.#els.stick.getBoundingClientRect();
      const x = this.#origin.x - rest.left - rest.width / 2;
      const y = this.#origin.y - rest.top - rest.height / 2;
      this.#els.stick.style.translate = `${x}px ${y}px`;
    });
  }

  readonly #onMove = (event: PointerEvent): void => {
    if (event.pointerId !== this.#pointer) return;
    const radius = STICK_RADIUS * this.#scale();
    const dx = (event.clientX - this.#origin.x) / radius;
    const dy = (event.clientY - this.#origin.y) / radius;
    const len = Math.hypot(dx, dy);
    const clamped = len > 1 ? { x: dx / len, y: dy / len } : { x: dx, y: dy };
    this.#move = len < DEAD_ZONE ? { x: 0, y: 0 } : clamped;
    this.#els.knob.style.translate = `${clamped.x * radius}px ${clamped.y * radius}px`;
  };

  readonly #onUp = (event: PointerEvent): void => {
    if (event.pointerId !== this.#pointer) return;
    this.#pointer = null;
    this.#move = { x: 0, y: 0 };
    if (this.#placing !== null) window.cancelAnimationFrame(this.#placing);
    this.#placing = null;
    this.#els.stick.style.translate = '0 0';
    this.#els.knob.style.translate = '0 0';
  };

  get move(): { x: number; y: number } {
    return this.#move;
  }

  takeShield(): boolean {
    const v = this.#shield;
    this.#shield = false;
    return v;
  }

  takeIon(): boolean {
    const v = this.#ion;
    this.#ion = false;
    return v;
  }
}
