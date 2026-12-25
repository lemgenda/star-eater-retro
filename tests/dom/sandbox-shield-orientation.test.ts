import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const sandbox = readFileSync(join(ROOT, 'sandbox', 'starship-sandbox.html'), 'utf8');
const appearance = JSON.parse(readFileSync(join(ROOT, 'data', 'ship-appearance.json'), 'utf8')) as {
  futuristic: {
    orientations: Record<string, string>;
    shields: Record<string, { orientation: string }>;
  };
};

describe('sandbox shield orientation round-trip', () => {
  it('keeps hull and shield orientation as independent production settings', () => {
    expect(appearance.futuristic.orientations['shadow']).toBe('down');
    expect(appearance.futuristic.shields['shadow']?.orientation).toBe('up');
    expect(sandbox).toContain('id="orientation"');
    expect(sandbox).toContain('id="shieldOrientation"');
  });

  it('edits and shows the separate shield orientation setting', () => {
    expect(sandbox).toContain("settings.shieldOrientation = document.getElementById('shieldOrientation').value");
    expect(sandbox).toContain("document.getElementById('shieldOrientation').value = settings.shieldOrientation");
  });

  it('renders shield orientation without reusing hull orientation', () => {
    expect(sandbox).toContain("if (mapperSettings.shieldOrientation === 'up') ctx.rotate(Math.PI)");
    expect(sandbox).not.toContain('shipAppearanceDefaults.futuristic.shields[bucketKey].orientation');
  });
});
