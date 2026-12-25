/** The stage of a drawn ship: what `hangar-drawn.ts` asks of the scenes of Modern and Retro. */
import type { ShipArt } from '../render/modern-ship-pictures.ts';

/** The middle of the landing pad on the stage. */
export const PAD = { x: 480, y: 280 } as const;

export interface HangarScene {
  /** The element that fills the window. */
  readonly element: HTMLElement;
  /** The size of the ship on the stage, in the unit of its mounts. */
  readonly shipSize: number;
  /** The ship can only stand at multiples of this many degrees. */
  readonly step: number;
  /** Show another picture of the ship at the last angle. */
  show(ship: ShipArt): void;
  turn(angle: number): void;
}
