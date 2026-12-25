/**
 * Turns a drawn ship in the hangar of Modern and Retro: slowly all the way
 * round while the player looks around, and the short way to the angle that
 * shows a chosen part. The player can hold it, and with Reduce motion it never
 * moves by itself. Angles are in degrees, clockwise from the nose pointing up.
 */

/** One full turn takes this long, as long as a film of the Futuristic hangar. */
const TURN_SECONDS = 10;
/** The run to a part takes this long. */
const RUN_MS = 500;

const wrap = (angle: number): number => ((angle % 360) + 360) % 360;
/** The short way from one angle to another, from -180 to 180. */
const shortWay = (from: number, to: number): number => wrap(to - from + 180) - 180;

export class ShipTurntable {
  readonly #paint: (angle: number) => void;
  readonly #calm: () => boolean;
  #angle = 0;
  #held = false;
  /** The movement in progress; an older one stops when this changes. */
  #run = 0;

  /** `paint` shows the ship at an angle; `calm` says whether motion is reduced. */
  constructor(paint: (angle: number) => void, calm: () => boolean) {
    this.#paint = paint;
    this.#calm = calm;
  }

  get held(): boolean {
    return this.#held;
  }

  set held(held: boolean) {
    this.#held = held;
    this.turn();
  }

  /** The window opened: with Reduce motion the ship starts held. */
  open(): void {
    this.#held = this.#calm();
    this.#set(0);
  }

  close(): void {
    this.#run += 1;
  }

  /** Paint the ship again where it stands. */
  repaint(): void {
    this.#paint(this.#angle);
  }

  turn(): void {
    this.#run += 1;
    if (this.#held) return;
    this.#move((passed) => {
      this.#set(this.#angle + (passed / 1000) * (360 / TURN_SECONDS));
      return true;
    });
  }

  goTo(angle: number, arrived: () => void): void {
    this.#run += 1;
    const from = this.#angle;
    const way = shortWay(from, angle);
    if (this.#held || this.#calm() || way === 0) {
      this.#set(angle);
      arrived();
      return;
    }
    let time = 0;
    this.#move((passed) => {
      time += passed;
      const left = 1 - Math.min(1, time / RUN_MS);
      this.#set(angle - way * left ** 3);
      if (left > 0) return true;
      arrived();
      return false;
    });
  }

  #set(angle: number): void {
    this.#angle = wrap(angle);
    this.#paint(this.#angle);
  }

  /** Call `step` with the milliseconds passed on every screen refresh, until it returns false. */
  #move(step: (passed: number) => boolean): void {
    const run = this.#run;
    let last = performance.now();
    const frame = (): void => {
      if (run !== this.#run) return;
      const now = performance.now();
      const passed = now - last;
      last = now;
      if (step(passed)) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
}
