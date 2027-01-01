/**
 * Without a picture the shield is drawn as in the game.
 */
import { pressControl } from '../../sandbox-parts.ts';
import { SHOTS } from '../evidence.ts';
import type { Workbench } from './bench.ts';
import { join } from 'node:path';

export async function canvasShield(bench: Workbench): Promise<void> {
  const { page, choose, check } = bench;
  // The obstacle and beam-preview probes above can run long enough for
  // transient sandbox damage to occur. Reset through the visible controls so
  // this independent CSS fallback assertion starts at full shield integrity.
  await pressControl(page, 'clearDroneBtn');
  await pressControl(page, 'resetShipBtn');
  // Exercise the missing-sheet fallback and verify the same canvas painter
  // used by production, rather than a separate CSS approximation.
  await choose('shieldSource', 'css');
  await page.waitForFunction(() => {
    const shield = document.querySelector<HTMLElement>('#css-shield');
    const strokes = (window as unknown as { __sandboxShieldStrokes?: { radius: number; width: number }[] }).__sandboxShieldStrokes ?? [];
    return shield !== null && getComputedStyle(shield).display === 'none'
      && strokes.some((entry) => Math.abs(entry.radius - 54) < 0.08 && Math.abs(entry.width - 7.15) < 0.08);
  });
  const shieldFallback = await page.evaluate(() => {
    const strokes = (window as unknown as {
      __sandboxShieldStrokes?: { radius: number; width: number; alpha: number; color: string; shadowBlur: number }[];
    }).__sandboxShieldStrokes ?? [];
    return strokes.filter((entry) => Math.abs(entry.radius - 54) < 0.08);
  });
  const baseShieldStroke = shieldFallback.find((entry) => Math.abs(entry.width - 7.15) < 0.08);
  const innerShieldStroke = shieldFallback.find((entry) => Math.abs(entry.width - 2.5) < 0.08);
  check(baseShieldStroke !== undefined, 'Futuristic canvas shield fallback should preserve the full-HP base thickness plus the level-10 variation bonus.');
  check(innerShieldStroke !== undefined, 'Futuristic canvas shield fallback should draw the shared inner rim.');
  if (baseShieldStroke !== undefined) {
    check(baseShieldStroke.color === '#eaffe0' || baseShieldStroke.color === 'rgb(234, 255, 224)', 'Futuristic canvas shield fallback should use the shared SHIELD_RIM tint.');
    check(Math.abs(baseShieldStroke.alpha - 0.9) < 0.01, 'Futuristic canvas shield fallback should use the shared Futuristic glow alpha.');
    check(baseShieldStroke.shadowBlur === 0, 'Futuristic canvas shield fallback should not add a shadow glow.');
  }
  await page.screenshot({ path: join(SHOTS, 'sandbox-futuristic-canvas-shield-fallback.png') });
}
