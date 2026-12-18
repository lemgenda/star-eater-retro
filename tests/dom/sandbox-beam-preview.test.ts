import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const sandbox = readFileSync(join(process.cwd(), 'sandbox', 'starship-sandbox.html'), 'utf8');
const productionBeam = readFileSync(join(process.cwd(), 'js', 'modules', 'weapons', 'nose-beam.ts'), 'utf8');

describe('sandbox beam preview contract', () => {
  it('uses configured production mounts for beam origins', () => {
    expect(sandbox).toContain("import { centeredShipModuleMount, shipMountToArena } from '../shared/ship-mount-geometry.ts'");
    expect(sandbox).toContain('activeMountTable.modules.wingTipLasers');
    expect(sandbox).toContain('activeMountTable.modules.noseEmitter');
    expect(sandbox).toContain('shipMountToArena({ x: ship.x, y: ship.y }, ship.angle, hullSize, mount)');
  });

  it('expands from the mount according to the beam-speed mastery slider', () => {
    expect(sandbox).toContain('ship.beamTimer += dt');
    expect(sandbox).toContain('const reachSpeed = 600 + ((state.beamSpeed - 1) / 9) * 2400');
    expect(sandbox).toContain('Math.min(maxReach, reachSpeed * ship.beamTimer)');
  });

  it('clips at the first drone and clears enemy projectiles along the reached segment', () => {
    expect(sandbox).toContain('nearestCircleEntry(from, fullTo');
    expect(sandbox).toContain('const clippedTo = firstDistance < Math.hypot(fullTo.x - from.x, fullTo.y - from.y)');
    expect(sandbox).toContain('pointAlongSegment(from, fullTo, firstDistance)');
    expect(sandbox).toContain('distancePointToSegment({ x: projectile.x, y: projectile.y }, from, clippedTo)');
    expect(sandbox).toContain('enemyProjs.splice(i, 1)');
  });

  it('shares production rectangle and band occlusion geometry with sandbox obstacles', () => {
    expect(sandbox).toContain("import { distancePointToSegment, nearestBandEntry, nearestCircleEntry, nearestRectEntry, pointAlongSegment } from '../shared/beam-geometry.ts'");
    expect(sandbox).toContain('const projectiles = [], enemyProjs = [], particles = [], pulses = [], drones = [], floaters = [], environmentalObstacles = []');
    expect(sandbox).toContain("document.getElementById('spawnCircleObstacleBtn')");
    expect(sandbox).toContain("document.getElementById('spawnRectObstacleBtn')");
    expect(sandbox).toContain("document.getElementById('spawnBandObstacleBtn')");
    expect(sandbox).toContain("if (obstacle.state !== 'live') continue");
    expect(sandbox).toContain('nearestRectEntry(from, fullTo');
    expect(sandbox).toContain('nearestBandEntry(from, fullTo');
    expect(sandbox).toContain('if (firstDrone !== null) firstDrone.hp -= dps');
  });
  it('uses the same shared circle, rectangle, and band geometry in production', () => {
    expect(productionBeam).toContain("import { nearestBandEntry, nearestCircleEntry, nearestRectEntry } from '../../../shared/beam-geometry.ts'");
    expect(productionBeam).toContain('nearestCircleEntry(s.from, s.to');
    expect(productionBeam).toContain('nearestRectEntry(s.from, s.to');
    expect(productionBeam).toContain('nearestBandEntry(s.from, s.to');
    expect(productionBeam).not.toContain('function rayRectEntry');
    expect(productionBeam).not.toContain('function rayCircleEntry');
  });

});
