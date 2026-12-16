/** Touch source: virtual stick, two power buttons and held fire and beam buttons (guide 8.2). */
const DEAD_ZONE = 0.15;
const STICK_RADIUS = 60;

export interface TouchElements {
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

export class TouchInput {
  #pointer: number | null = null;
  #origin = { x: 0, y: 0 };
  #originFrame: number | null = null;
  #originReady = false;
  #lastPointerEvent: PointerEvent | null = null;
  #move = { x: 0, y: 0 };
  #shield = false;
  #ion = false;
  readonly #fire: HeldButton;
  readonly #beam: HeldButton;
  readonly #els: TouchElements;

  constructor(els: TouchElements) {
    this.#els = els;
    this.#scheduleOriginUpdate();
    window.addEventListener('resize', this.#scheduleOriginUpdate, { passive: true });
    window.addEventListener('scroll', this.#scheduleOriginUpdate, { capture: true, passive: true });
    els.stick.addEventListener('pointerdown', this.#onDown);
    els.stick.addEventListener('pointermove', this.#onMove);
    els.stick.addEventListener('pointerup', this.#onUp);
    els.stick.addEventListener('pointercancel', this.#onUp);
    els.shield.addEventListener('click', () => {
      this.#shield = true;
    });
    els.ion.addEventListener('click', () => {
      this.#ion = true;
    });
    this.#fire = new HeldButton(els.fire);
    this.#beam = new HeldButton(els.beam);
  }

  /** Whether the fire button is held down. */
  get fireHeld(): boolean {
    return this.#fire.held;
  }

  /** Whether the beam button is held down. */
  get beamHeld(): boolean {
    return this.#beam.held;
  }

  /** Coalesce geometry reads into the next frame, outside input and scroll handlers. */
  readonly #scheduleOriginUpdate = (): void => {
    if (this.#originFrame !== null) return;
    this.#originFrame = window.requestAnimationFrame(() => {
      this.#originFrame = null;
      const rect = this.#els.stick.getBoundingClientRect();
      this.#origin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      this.#originReady = true;
      if (this.#pointer !== null && this.#lastPointerEvent) this.#applyMove(this.#lastPointerEvent);
    });
  };

  readonly #onDown = (event: PointerEvent): void => {
    this.#pointer = event.pointerId;
    this.#lastPointerEvent = event;
    this.#els.stick.setPointerCapture(event.pointerId);
    this.#onMove(event);
  };

  readonly #onMove = (event: PointerEvent): void => {
    if (event.pointerId !== this.#pointer) return;
    this.#lastPointerEvent = event;
    if (!this.#originReady) return;
    this.#applyMove(event);
  };

  #applyMove(event: PointerEvent): void {
    const dx = (event.clientX - this.#origin.x) / STICK_RADIUS;
    const dy = (event.clientY - this.#origin.y) / STICK_RADIUS;
    const len = Math.hypot(dx, dy);
    const clamped = len > 1 ? { x: dx / len, y: dy / len } : { x: dx, y: dy };
    this.#move = len < DEAD_ZONE ? { x: 0, y: 0 } : clamped;
    this.#els.knob.style.translate = `${clamped.x * STICK_RADIUS}px ${clamped.y * STICK_RADIUS}px`;
  };

  readonly #onUp = (event: PointerEvent): void => {
    if (event.pointerId !== this.#pointer) return;
    this.#pointer = null;
    this.#lastPointerEvent = null;
    this.#move = { x: 0, y: 0 };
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
