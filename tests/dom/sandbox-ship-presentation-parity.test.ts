import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const sandbox = readFileSync(join(ROOT, 'sandbox', 'starship-sandbox.html'), 'utf8');

describe('sandbox ship presentation contract integration', () => {
  it('uses the production shared presentation model and shared module painters', () => {
    expect(sandbox).toContain("import { buildShipPresentation, FUTURISTIC_SHEET_LAYER_ORDER } from '../shared/ship-presentation.ts'");
    expect(sandbox).toContain("from '../js/modules/render/ship-module-painter.ts'");
    expect(sandbox).toContain("style: ({ '8bit': 'retro', '2d': 'modern', '3d': 'futuristic' })[vStyle]");
    expect(sandbox).toContain('decalColour: decalNone ? null : decalColor');
    expect(sandbox).toContain('const presentationById = Object.fromEntries(shipPresentation.map(layer => [layer.id, layer]))');
    expect(sandbox).toContain('beamVisible: state.beamUnlocked');
    expect(sandbox).toContain("blasterAnimation: ship.fireTimer > 0 ? 'firing' : 'idle'");
    expect(sandbox).toContain('hullHit: ship.hitTimer > 0');
    expect(sandbox).toContain('ship.hitTimer = gameConfig.player.invulnerability');
    expect(sandbox).not.toContain('beamVisible: true');
    expect(sandbox).not.toContain("blasterAnimation: 'idle'");
    expect(sandbox).not.toContain('hullHit: false');
  });

  it('gates shared component painters and Futuristic sheet rows by canonical layer visibility', () => {
    expect(sandbox).toContain('if (presentationById.engineGlow.visible) drawEngineGlow');
    expect(sandbox).toContain('if (presentationById.engine.visible) drawEngine');
    expect(sandbox).toContain('if (presentationById.beamWeapon.visible) drawBeamWeapon');
    expect(sandbox).toContain('if (!layer.visible) continue');
    expect(sandbox).toContain('if (presentationById.projectileWeapon.visible) {');
    expect(sandbox).toContain('drawIonCore(ctx, presentationById.ionCore');
    expect(sandbox).toContain('drawShipShield(');
  });

  it('loads bundled Futuristic sheets from the canonical shared asset directory', () => {
    expect(sandbox).toContain("img.src = `../assets/images/styles/futuristic/ships/${name}`");
    expect(sandbox).not.toContain("img.src = `./assets/${name}`");
  });

  it('preserves the canonical 256px cell boundaries for updated production sheets', () => {
    expect(sandbox).toContain('c.width === 2560 && c.height === 1536');
    expect(sandbox).toContain('minX = 0; minY = 0; maxX = c.width - 1; maxY = c.height - 1');
    expect(sandbox).toContain('const cellW = gridW / 10');
    expect(sandbox).toContain('const cellH = gridH / 6');
    expect(sandbox).toContain('const centers = Array.from({ length: 6 }, () => Array(10))');
  });

  it('uses the production canvas shield painter for the Futuristic missing-sheet fallback', () => {
    expect(sandbox).toContain("if (vStyle === '3d' && ship.shieldOn && (!useSpriteSheet || shieldSrc === 'css'))");
    expect(sandbox).toContain('drawShipShield(');
    expect(sandbox).not.toContain('cssShield.style.border');
  });

  it('keeps hull/decal colour ownership style-specific', () => {
    expect(sandbox).toContain('drawRetroHull(ctx, 86 + presentationById.hull.variation * 2.2, hullColor');
    expect(sandbox).toContain('buildModernShipSvg(hullColor, decalNone ? null : decalColor, presentationById.hull.variation)');
    expect(sandbox).not.toContain('css-shield');
    expect(sandbox).toContain("'futuristic',\n      shieldHealth");
  });
});
