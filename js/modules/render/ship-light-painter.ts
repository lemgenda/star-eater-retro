/**
 * The lights around the player's ship in Retro and Futuristic: exhaust, brake
 * jets, Star Power and the glow of a pickup. Modern shows them in the page
 * (`modern-ship-effects.ts`) and paints them here until that module is loaded.
 * The game and the sandbox share these painters.
 */
import type { Vec2 } from '../core/vec2.ts';
import { flameColor, type Exhaust } from './exhaust.ts';
import type { PaintFrame } from './presenter.ts';
import { warnOff } from './ship-module-painter.ts';

/** The light around the ship after a pickup. */
export function drawPickupGlow(f: PaintFrame, p: Vec2, size: number): void {
  const radius = size * 0.83;
  const g = f.ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, radius);
  g.addColorStop(0, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  f.ctx.fillStyle = g;
  f.ctx.beginPath();
  f.ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
  f.ctx.fill();
}

/** Endless Star Power: a steady ring marking the reach of the burning aura. */
export function drawAura(f: PaintFrame, p: Vec2, radius: number): void {
  const ctx = f.ctx;
  ctx.save();
  ctx.strokeStyle = 'rgba(150, 215, 255, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Star Power: pulsing aura, turning light rays, orbiting sparks. */
export function drawStarPower(f: PaintFrame, p: Vec2, left: number, size: number): void {
  const ctx = f.ctx;
  const t = f.reducedMotion ? 0 : f.time;
  const dim = warnOff(left, f.time) ? 0.45 : 1;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const r = size * (1.08 + Math.sin(t * 7) * 0.12);
  const inner = size * 0.375;
  const tip = r + size * 0.46;
  const orbit = r - size * 0.17;
  const g = ctx.createRadialGradient(p.x, p.y, 6, p.x, p.y, r);
  g.addColorStop(0, `rgba(190, 235, 255, ${0.9 * dim})`);
  g.addColorStop(0.45, `rgba(30, 144, 255, ${0.55 * dim})`);
  g.addColorStop(1, 'rgba(30, 144, 255, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(150, 215, 255, ${0.35 * dim})`;
  for (let i = 0; i < 8; i++) {
    const a = t * 1.6 + (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(a - 0.08) * inner, p.y + Math.sin(a - 0.08) * inner);
    ctx.lineTo(p.x + Math.cos(a) * tip, p.y + Math.sin(a) * tip);
    ctx.lineTo(p.x + Math.cos(a + 0.08) * inner, p.y + Math.sin(a + 0.08) * inner);
    ctx.fill();
  }
  ctx.fillStyle = `rgba(255, 255, 255, ${dim})`;
  for (let i = 0; i < 3; i++) {
    const a = -t * 4 + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * orbit, p.y + Math.sin(a) * orbit, size / 16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The sparks behind the ship. */
export function drawFlame(f: PaintFrame, exhaust: Exhaust): void {
  const ctx = f.ctx;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const pt of exhaust.particles) {
    const heat = pt.life / pt.max;
    ctx.globalAlpha = Math.min(1, heat * 1.1);
    ctx.fillStyle = flameColor(heat);
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * (0.6 + (1 - heat) * 0.9), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Bright cone at the nozzle while burning; length follows thrust. */
export function drawNozzle(f: PaintFrame, p: Vec2, facing: number, thrust: number, size: number): void {
  if (thrust <= 0) return;
  const ctx = f.ctx;
  const flicker = f.reducedMotion ? 1 : 0.8 + Math.random() * 0.4;
  const len = size * (0.25 + 0.45 * thrust) * flicker;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(facing);
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(-size * 0.4, 0, -size * 0.4 - len, 0);
  g.addColorStop(0, 'rgba(255, 250, 220, 0.95)');
  g.addColorStop(0.5, 'rgba(255, 190, 60, 0.7)');
  g.addColorStop(1, 'rgba(255, 90, 30, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-size * 0.38, -size * 0.12);
  ctx.lineTo(-size * 0.4 - len, 0);
  ctx.lineTo(-size * 0.38, size * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Twin forward-facing jets while the ship applies reverse thrust. */
export function drawBrakeJets(f: PaintFrame, p: Vec2, facing: number, braking: number, size: number): void {
  if (braking <= 0) return;
  const ctx = f.ctx;
  const strength = Math.min(1, braking / 0.8);
  const len = size * (0.12 + 0.2 * strength);
  const width = size * 0.035;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(facing);
  ctx.globalCompositeOperation = 'lighter';
  for (const side of [-1, 1]) {
    const y = side * size * 0.11;
    const gradient = ctx.createLinearGradient(size * 0.28, y, size * 0.28 + len, y);
    gradient.addColorStop(0, 'rgba(255,255,255,0.95)');
    gradient.addColorStop(0.55, 'rgba(190,235,255,0.72)');
    gradient.addColorStop(1, 'rgba(100,190,255,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(size * 0.28, y - width);
    ctx.lineTo(size * 0.28 + len, y);
    ctx.lineTo(size * 0.28, y + width);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
