import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const sandbox = readFileSync(join(ROOT, 'sandbox', 'starship-sandbox.html'), 'utf8');

describe('sandbox ship presentation contract integration', () => {
  it('uses the production shared presentation model and shared module painters', () => {
    expect(sandbox).toContain("import { buildShipPresentation } from '../shared/ship-presentation.ts'");
    expect(sandbox).toContain('of arrangedSheetRows(partLayout)');
    expect(sandbox).toContain("from '../js/modules/render/ship-module-painter.ts'");
    expect(sandbox).toContain("style: ({ '8bit': 'retro', '2d': 'modern', '3d': 'futuristic' })[vStyle]");
    expect(sandbox).toContain("decalColour: vStyle === '3d' || decalNone ? null : decalColor");
    expect(sandbox).toContain('const presentationById = Object.fromEntries(shipPresentation.map(layer => [layer.id, layer]))');
  });

  it('gates shared component painters and Futuristic sheet rows by canonical layer visibility', () => {
    expect(sandbox).toContain('if (!layer.visible) continue');
    expect(sandbox).toContain('drawShipShield(');
    expect(sandbox).toContain('img.src = `../assets/images/styles/futuristic/ships/${name}`');
  });

  it('uses the production canvas shield painter for the Futuristic missing-sheet fallback', () => {
    expect(sandbox).toContain("if (vStyle === '3d' && ship.shieldOn && (!useSpriteSheet || shieldSrc === 'css'))");
    expect(sandbox).toContain('drawShipShield(');
    expect(sandbox).not.toContain('cssShield.style.border');
  });

  it('keeps hull/decal colour ownership style-specific', () => {
    expect(sandbox).toContain("new ModernShipPictures(() => undefined, 'retro')");
    expect(sandbox).toContain('retroShips.get(shipPresentation, drawnLook, false, activeMountTable, partLayout)');
    expect(sandbox).toContain("modernShipSvg(shipPresentation, drawnLook, activeMountTable, false, 'modern', partLayout)");
    expect(sandbox).toContain('decal: decalNone ? null : decalColor');
  });
});
