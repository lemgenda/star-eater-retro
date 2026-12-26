/** Every scene as a drawing. Loaded with the first scene of Modern or Retro. */
import type { SceneId } from '../scene-ids.ts';
import { titanDefeat, titanDefeatIntro, titanIntro } from './biohazard-titan-scenes.ts';
import { horrorDefeat, horrorDefeatIntro, horrorIntro } from './cosmic-horror-scenes.ts';
import type { Painter } from './kit.ts';
import { meteorDefeat, meteorDefeatIntro, meteorIntro } from './meteor-commander-scenes.ts';
import { reaperDefeat, reaperDefeatIntro, reaperIntro } from './skull-reaper-scenes.ts';
import { gameOver, mainIntro, victory } from './story-scenes.ts';
import { machineDefeat, machineDefeatIntro, machineIntro } from './the-machine-scenes.ts';

export const DRAWN_SCENES: Readonly<Record<SceneId, Painter>> = {
  'main-intro': mainIntro,
  'game-over': gameOver,
  victory,
  'meteorCommander-intro': meteorIntro,
  'meteorCommander-defeat-intro': meteorDefeatIntro,
  'meteorCommander-defeat': meteorDefeat,
  'skullReaper-intro': reaperIntro,
  'skullReaper-defeat-intro': reaperDefeatIntro,
  'skullReaper-defeat': reaperDefeat,
  'theMachine-intro': machineIntro,
  'theMachine-defeat-intro': machineDefeatIntro,
  'theMachine-defeat': machineDefeat,
  'biohazardTitan-intro': titanIntro,
  'biohazardTitan-defeat-intro': titanDefeatIntro,
  'biohazardTitan-defeat': titanDefeat,
  'cosmicHorror-intro': horrorIntro,
  'cosmicHorror-defeat-intro': horrorDefeatIntro,
  'cosmicHorror-defeat': horrorDefeat,
};
