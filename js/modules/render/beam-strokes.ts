/** The lines an enemy's beam is made of, wide to narrow: one list for the canvas and for Modern's SVG. */
import { beamEnd, isBeamLive } from '../combat/spawn.ts';
import type { BeamState } from '../world/types.ts';
import { enemyFireColour } from './enemy-fire-colours.ts';
import { DANGER, TELEGRAPH } from './presenter.ts';
import type { Stroke } from './ship-module-painter.ts';

/** An enemy's beam: a danger colour around a white core, or a dashed warning before it is live. */
export function enemyBeamStrokes(b: BeamState, santa: boolean): Stroke[] {
  if (b.dead) return [];
  const line = { from: b.origin, to: beamEnd(b) };
  if (!isBeamLive(b)) return [{ ...line, color: TELEGRAPH, width: 2, opacity: 1, dash: [12, 10] }];
  return [
    { ...line, color: b.kind === 'cosmicRay' ? '#c77dff' : enemyFireColour(DANGER, santa), width: b.width + 6, opacity: 0.35 },
    { ...line, color: '#ffffff', width: Math.max(2, b.width / 2), opacity: 1 },
  ];
}
