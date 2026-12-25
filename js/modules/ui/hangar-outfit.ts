/**
 * What a style brings to the hangar window (`hangar-bay.ts`): its ships, the
 * stage they turn on, and the choices beside the part buttons.
 */
import type { Profile, ProfileUpdate } from '../../../shared/accounts-contract.ts';
import type { HangarPart } from './hangar-cards.ts';

/** The stage in the window, in the units of the part marks. */
export const STAGE = { width: 960, height: 540 } as const;

export interface OutfitContext {
  readonly profile: () => Profile | null;
  /** Whether motion is reduced. */
  readonly calm: () => boolean;
  /** The player changed the configuration. */
  readonly changed: () => void;
}

export interface HangarOutfit {
  /** Whether the ship stands still until the player moves it. */
  held: boolean;
  readonly shipName: string;
  /** Whether the configuration on screen is the saved one. */
  readonly saved: boolean;
  /** The window opened: show the saved configuration. */
  open(): void;
  /** The window closed: let the ship go. */
  close(): void;
  /** Go to the next or the previous ship. */
  change(direction: -1 | 1): void;
  /** Let the ship turn, unless the player holds it. */
  turn(): void;
  /** Turn the ship to a part and stop there; `arrived` is called once it stands. */
  turnTo(part: HangarPart, arrived: () => void): void;
  /** Where the part is on the stage once the ship has turned to it. */
  mark(part: HangarPart): readonly [x: number, y: number];
  /** Show the choices of this ship again. */
  draw(): void;
  /** The configuration as the account saves it. */
  update(): ProfileUpdate;
}

export type OutfitMaker = new (context: OutfitContext) => HangarOutfit;
