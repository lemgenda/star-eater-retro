import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const productionBeam = readFileSync(join(process.cwd(), 'js', 'modules', 'weapons', 'nose-beam.ts'), 'utf8');

describe('sandbox beam preview contract', () => {
  it('uses the same shared circle, rectangle, and band geometry in production', () => {
    expect(productionBeam).toContain("import { nearestBandEntry, nearestCircleEntry, nearestRectEntry } from '../../../shared/beam-geometry.ts'");
    expect(productionBeam).toContain('nearestCircleEntry(s.from, s.to');
    expect(productionBeam).toContain('nearestRectEntry(s.from, s.to');
    expect(productionBeam).toContain('nearestBandEntry(s.from, s.to');
    expect(productionBeam).not.toContain('function rayRectEntry');
    expect(productionBeam).not.toContain('function rayCircleEntry');
  });
});
