/** Where a beam of the workbench ends: at the first bot or live obstacle in its way. */
import { type BeamPoint, nearestBandEntry, nearestCircleEntry, nearestRectEntry, pointAlongSegment } from '../shared/beam-geometry.ts';
import type { SandboxObstacle } from './game-arena.ts';

interface Bot {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

interface BeamEnd<B extends Bot> {
  readonly to: BeamPoint;
  /** The bot that is hit; null when nothing or an obstacle ends the beam. */
  readonly bot: B | null;
  readonly blocker: 'drone' | SandboxObstacle['type'] | null;
}

/** How far along the beam an obstacle begins, widened by half the beam. */
function entryOf(from: BeamPoint, to: BeamPoint, obstacle: SandboxObstacle, half: number): number | null {
  switch (obstacle.type) {
    case 'circle':
      return nearestCircleEntry(from, to, { x: obstacle.x, y: obstacle.y, radius: obstacle.radius + half });
    case 'rect':
      return nearestRectEntry(from, to, { x: obstacle.x - half, y: obstacle.y - half, width: obstacle.width + half * 2, height: obstacle.height + half * 2 });
    case 'band':
      return nearestBandEntry(from, to, obstacle, half);
  }
}

export function beamEnd<B extends Bot>(from: BeamPoint, to: BeamPoint, width: number, obstacles: readonly SandboxObstacle[], bots: readonly B[]): BeamEnd<B> {
  const half = width / 2;
  let nearest = Math.hypot(to.x - from.x, to.y - from.y);
  let end: BeamEnd<B> = { to, bot: null, blocker: null };
  const reach = (entry: number | null, bot: B | null, blocker: BeamEnd<B>['blocker']): void => {
    if (entry === null || entry >= nearest) return;
    nearest = entry;
    end = { to: pointAlongSegment(from, to, entry), bot, blocker };
  };
  for (const obstacle of obstacles) if (obstacle.state === 'live') reach(entryOf(from, to, obstacle, half), null, obstacle.type);
  for (const bot of bots) reach(nearestCircleEntry(from, to, { x: bot.x, y: bot.y, radius: bot.r + half }), bot, 'drone');
  return end;
}

const GAP_WIDTH = 52;

/** A new obstacle around a point; the gap of a band lies on the point or beside it. */
export function obstacleAt(type: SandboxObstacle['type'], { x, y }: BeamPoint, state: SandboxObstacle['state'], gapAligned: boolean): SandboxObstacle {
  switch (type) {
    case 'circle':
      return { type, x, y, radius: 24, state };
    case 'rect':
      return { type, x: x - 22, y: y - 26, width: 44, height: 52, state };
    case 'band':
      return { type, y, height: 42, gapX: gapAligned ? x - GAP_WIDTH / 2 : x + 70, gapWidth: GAP_WIDTH, state };
  }
}
