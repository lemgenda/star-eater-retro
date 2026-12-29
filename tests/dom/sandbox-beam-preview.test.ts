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
    expect(sandbox).toContain('Math.min(beam.range, beam.reachSpeed * ship.beamTimer)');
  });

  it('hurts the bot it ends at and clears enemy shots along the way it reached', () => {
    expect(sandbox).toContain('beamEnd(from, fullTo, width, environmentalObstacles, drones)');
    expect(sandbox).toContain('if (bot !== null) bot.hp -= dps');
    expect(sandbox).toContain('distancePointToSegment({ x: projectile.x, y: projectile.y }, from, clippedTo)');
    expect(sandbox).toContain('enemyProjs.splice(i, 1)');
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
