import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { shieldViews } from '../../js/modules/render/modern-ship-effects.ts';
import { shieldWidth } from '../../js/modules/render/ship-module-painter.ts';

const ROOT = process.cwd();
const sandbox = readFileSync(join(ROOT, 'sandbox', 'starship-sandbox.html'), 'utf8');
const game = JSON.parse(readFileSync(join(ROOT, 'data', 'game.json'), 'utf8')) as {
  player: { size: number };
  powerups: { shield: { radius: number } };
};

describe('sandbox shield geometry parity', () => {
  it('shows the shield as large as the game does, around a ship of the size in the game', () => {
    expect(game.player.size).toBe(72);
    expect(game.powerups.shield.radius).toBe(54);
    expect(sandbox).toContain('gameConfig.powerups.shield.radius * (shipSize / gameConfig.player.size)');
    expect(sandbox).toContain('gameConfig.powerups.shield.radius * (hullSize / gameConfig.player.size)');
    expect(sandbox).toContain('gameConfig.powerups.shield.radius * (SHIP_SIZE / gameConfig.player.size)');
    // The ship keeps one size, at every rank of the hull.
    expect(sandbox).toContain('const shipSize = SHIP_SIZE;');
    expect(sandbox).toContain('const hullSize = SHIP_SIZE;');
    expect(sandbox).not.toContain('86 +');
    expect(sandbox).not.toContain('38 + state.shield * 2.5');
    expect(sandbox).not.toContain('const sSize = 72 + shieldLine;');
  });

  it('keeps shield progression on stroke weight rather than changing the radius', () => {
    expect(shieldWidth(1, 10) - shieldWidth(1, 1)).toBeCloseTo(9 * 0.35);
    // The third ring of Modern is the shield itself.
    const ring = (step: number): { width: number | undefined; line: number | undefined } => {
      const view = shieldViews({ x: 0, y: 0 }, 36, '#daa520', step, 1, 1, 0)[2];
      return { width: view?.width, line: view?.line };
    };
    expect(ring(10).width).toBe(ring(1).width);
    expect(ring(10).line).toBe(shieldWidth(1, 10));
    expect(sandbox).toContain('const shieldRadius = gameConfig.powerups.shield.radius * (hullSize / gameConfig.player.size);');
    expect(sandbox).toContain('drawShipShield(');
    expect(sandbox).toContain('presentationById.shield');
    expect(sandbox).not.toContain('cssShield.style.border');
  });
});
