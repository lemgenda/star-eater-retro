import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const sandbox = readFileSync(join(ROOT, 'sandbox', 'starship-sandbox.html'), 'utf8');
const sharedPainter = readFileSync(join(ROOT, 'js', 'modules', 'render', 'ship-module-painter.ts'), 'utf8');
const playerPainter = readFileSync(join(ROOT, 'js', 'modules', 'render', 'player-painter.ts'), 'utf8');
const game = JSON.parse(readFileSync(join(ROOT, 'data', 'game.json'), 'utf8')) as {
  player: { size: number };
  powerups: { shield: { radius: number } };
};

describe('sandbox shield geometry parity', () => {
  it('scales the configured production shield radius by the sandbox preview hull size', () => {
    expect(game.player.size).toBe(48);
    expect(game.powerups.shield.radius).toBe(36);
    expect(sandbox).toContain('gameConfig.powerups.shield.radius * (shipSize / gameConfig.player.size)');
    expect(sandbox).toContain('gameConfig.powerups.shield.radius * (hullSize / gameConfig.player.size)');
    expect(sandbox).not.toContain('38 + state.shield * 2.5');
    expect(sandbox).not.toContain('const sSize = 72 + shieldLine;');
  });

  it('uses the same shared shield painter in production and the Futuristic sandbox fallback', () => {
    expect(sandbox).toContain('const shieldRadius = gameConfig.powerups.shield.radius * (hullSize / gameConfig.player.size);');
    expect(sandbox).toContain('drawShipShield(');
    expect(sandbox).toContain('presentationById.shield,');
    expect(sandbox).toContain("'futuristic',");
    expect(sandbox).not.toContain('css-shield');
    expect(sharedPainter).toContain('const levelBonus = Math.max(0, layer.variation - 1) * 0.35;');
    expect(playerPainter).toContain('shield(');
  });
});
