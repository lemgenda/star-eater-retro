/**
 * The arena layers under everything else: the grid, hazards with their
 * hatched telegraphs, boss beams, and radar wave markers.
 */
import { beamEnd, isBeamLive, isHazardLive } from '../combat/spawn.ts';
import type { BeamState, HazardState, World } from '../world/types.ts';
import { DANGER, TELEGRAPH, type Frame, type Presenter } from './presenter.ts';

/** The grid only: the starfield is CSS layers behind the transparent canvas. */
export function drawGrid(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.strokeStyle = 'rgba(80, 90, 160, 0.12)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= w; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += 80) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
}

export class ArenaPresenter implements Presenter {
  draw(f: Frame): void {
    for (const hz of f.world.hazards) this.#hazard(f.ctx, hz, f.world);
    for (const beam of f.world.beams) this.#beam(f.ctx, beam);
    this.#radar(f);
  }

  reset(): void {
    // The arena keeps no per-entity memory.
  }

  #hatch(ctx: CanvasRenderingContext2D, path: () => void, color: string): void {
    ctx.save();
    path();
    ctx.clip();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2;
    for (let i = -720; i < 1280 + 720; i += 18) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 720, 720);
      ctx.stroke();
    }
    ctx.restore();
  }

  #hazard(ctx: CanvasRenderingContext2D, hz: HazardState, world: World): void {
    const live = isHazardLive(hz);
    const color = live ? DANGER : TELEGRAPH;
    const sh = hz.shape;
    const path = (): void => {
      ctx.beginPath();
      switch (sh.type) {
        case 'circle':
          ctx.arc(sh.x, sh.y, sh.r, 0, Math.PI * 2);
          break;
        case 'rect':
          ctx.rect(sh.x, sh.y, sh.w, sh.h);
          break;
        case 'band':
          ctx.rect(0, sh.y - sh.h / 2, sh.gapX, sh.h);
          ctx.rect(sh.gapX + sh.gapW, sh.y - sh.h / 2, world.config.rules.arena.width - sh.gapX - sh.gapW, sh.h);
          break;
      }
    };
    if (hz.kind === 'blackHole' && sh.type === 'circle') {
      const g = ctx.createRadialGradient(sh.x, sh.y, 4, sh.x, sh.y, sh.r);
      g.addColorStop(0, 'rgba(0,0,0,0.95)');
      g.addColorStop(1, 'rgba(120,60,200,0.05)');
      ctx.fillStyle = g;
      path();
      ctx.fill();
      return;
    }
    if (sh.type === 'band' && !live) {
      // Telegraph the safe gap with a bright marker at the top edge.
      ctx.fillStyle = TELEGRAPH;
      ctx.fillRect(sh.gapX, 0, sh.gapW, 6);
    }
    if (live) {
      ctx.fillStyle = hz.kind === 'toxicCloud' || hz.kind === 'acidDrop' ? 'rgba(120, 255, 80, 0.35)' : 'rgba(255, 51, 85, 0.45)';
      path();
      ctx.fill();
    } else {
      this.#hatch(ctx, path, color);
    }
    ctx.setLineDash(live ? [] : [10, 8]);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    path();
    ctx.stroke();
    ctx.setLineDash([]);
  }

  #beam(ctx: CanvasRenderingContext2D, beam: BeamState): void {
    if (beam.dead) return;
    const end = beamEnd(beam);
    const live = isBeamLive(beam);
    ctx.save();
    ctx.lineCap = 'round';
    if (live) {
      ctx.strokeStyle = beam.kind === 'cosmicRay' ? '#c77dff' : DANGER;
      ctx.lineWidth = beam.width + 6;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.moveTo(beam.origin.x, beam.origin.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, beam.width / 2);
    } else {
      ctx.strokeStyle = TELEGRAPH;
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 10]);
    }
    ctx.beginPath();
    ctx.moveTo(beam.origin.x, beam.origin.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    ctx.restore();
  }

  #radar(f: Frame): void {
    const ctx = f.ctx;
    for (const w of f.world.spawners.radar) {
      const pulse = (f.time * 2) % 1;
      ctx.strokeStyle = '#00bfff';
      ctx.lineWidth = 2;
      for (const r of [12, 24 + pulse * 14]) {
        ctx.beginPath();
        ctx.arc(w.pos.x, w.pos.y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#00bfff';
      ctx.font = '10px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(Math.ceil(w.timer).toString(), w.pos.x, w.pos.y + 4);
    }
  }
}
