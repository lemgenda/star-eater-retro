/** The start of a run that can be recorded: the game and a replay build the same world from it. */
import type { GameConfig } from '../config/game-config.ts';
import { restoreRun, type RestoreOptions, type RunSnapshot } from '../saves/run-snapshot.ts';
import { startRun } from '../simulation/simulation.ts';
import type { World } from '../world/types.ts';
import type { NewRunOptions } from '../world/world.ts';

type Recorded<T extends NewRunOptions | RestoreOptions> = Omit<T, 'santa' | 'options' | 'hangar' | 'bonusPerk'> & Required<Pick<T, 'options' | 'hangar' | 'bonusPerk'>>;
/** A new run, or one that goes on from a stored level. Santa Adventure lives on the server and is not recorded. */
export type PlayStart = Recorded<NewRunOptions> & { readonly snapshot?: never } | Recorded<RestoreOptions> & { readonly snapshot: RunSnapshot };

export const worldOfPlay = (config: GameConfig, start: PlayStart): World =>
  start.snapshot === undefined ? startRun(config, start) : restoreRun(config, start.snapshot, start);
