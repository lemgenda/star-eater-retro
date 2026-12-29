/** How the ship of the workbench flies: the sliders of the Flight tab. */
import type { GameSetup } from '../shared/game-setup.ts';
import { byId } from '../js/modules/ui/dom.ts';
import type { ExactValues } from './exact-values.ts';

type Flight = GameSetup['flight'];

const share = (value: string): number => Number(value) / 100;
const percent = (value: number): number => Number((value * 100).toFixed(1));
const zeroG = (): HTMLInputElement => byId('zeroG', HTMLInputElement);

export class FlightSettings {
  readonly #values: ExactValues;

  constructor(values: ExactValues) {
    this.#values = values;
  }

  read(): Flight {
    return {
      zeroG: zeroG().checked,
      driftPct: this.#values.read('driftPct', share),
      turnSpeed: this.#values.read('turnSpd'),
      spinInertia: this.#values.read('spinPct', share),
      acceleration: this.#values.read('flightAcceleration'),
      brakeRatio: this.#values.read('flightBrakeRatio', share),
      maxSpeed: this.#values.read('flightMaxSpeed'),
    };
  }

  apply(flight: Flight): void {
    zeroG().checked = flight.zeroG;
    this.#values.show('driftPct', percent(flight.driftPct), flight.driftPct);
    this.#values.show('turnSpd', flight.turnSpeed, flight.turnSpeed);
    this.#values.show('spinPct', percent(flight.spinInertia), flight.spinInertia);
    this.#values.show('flightAcceleration', flight.acceleration, flight.acceleration);
    this.#values.show('flightBrakeRatio', percent(flight.brakeRatio), flight.brakeRatio);
    this.#values.show('flightMaxSpeed', flight.maxSpeed, flight.maxSpeed);
  }
}
