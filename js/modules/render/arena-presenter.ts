/**
 * The arena layer: hazards, enemy and boss beams, and radar warnings.
 * Colour is never the only cue: telegraphs are dashed and hatched.
 */
import { beamEnd, isBeamLive, isHazardLive } from '../combat/spawn.ts';
import type { BeamState, HazardState, World } from '../world/types.ts';
import { drawBeamArt } from './futuristic-beam-art.ts';
import { BossArt, drawBossBeam } from './futuristic-boss-art.ts';
import { enemyFireColour } from './enemy-fire-colours.ts';
import { arenaFont, DANGER, type DrawFrame, type Presenter, TELEGRAPH } from './presenter.ts';
import type { SpriteCache } from './sprite-cache.ts';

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

function hatch(ctx: CanvasRenderingContext2D, path: () => void, color: string): void {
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

/** `pictured`: the style has drawn the hazard, so only its warning pattern and its edge are missing. */
function hazard(ctx: CanvasRenderingContext2D, hz: HazardState, world: World, pictured: boolean): void {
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
    if (live && !pictured) {
      const g = ctx.createRadialGradient(sh.x, sh.y, 4, sh.x, sh.y, sh.r);
      g.addColorStop(0, 'rgba(0,0,0,0.95)');
      g.addColorStop(1, 'rgba(120,60,200,0.05)');
      ctx.fillStyle = g;
      path();
      ctx.fill();
    } else if (!live) {
      // A black hole is still a hazard during its wind-up: keep its danger
      // boundary visible without showing the active singularity early.
      hatch(ctx, path, color);
    }
    ctx.setLineDash(live ? [] : [10, 8]);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    path();
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }
  if (sh.type === 'band' && !live) {
    // Telegraph the safe gap with a bright marker at the top edge.
    ctx.fillStyle = TELEGRAPH;
    ctx.fillRect(sh.gapX, 0, sh.gapW, 6);
  }
  if (live && !pictured) {
    ctx.fillStyle = hz.kind === 'toxicCloud' || hz.kind === 'acidDrop' ? 'rgba(120, 255, 80, 0.35)' : 'rgba(255, 51, 85, 0.45)';
    path();
    ctx.fill();
  } else if (!live) {
    hatch(ctx, path, color);
  }
  ctx.setLineDash(live ? [] : [10, 8]);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  path();
  ctx.stroke();
  ctx.setLineDash([]);
}

function beam(ctx: CanvasRenderingContext2D, b: BeamState, sprites: SpriteCache, santa: boolean): void {
  if (b.dead) return;
  const end = beamEnd(b);
  const live = isBeamLive(b);
  if (live && sprites.style === 'futuristic' && (drawBeamArt(ctx, sprites, b) || drawBossBeam(ctx, sprites, b))) return;
  ctx.save();
  ctx.lineCap = 'round';
  if (live) {
    ctx.strokeStyle = b.kind === 'cosmicRay' ? '#c77dff' : enemyFireColour(DANGER, santa);
    ctx.lineWidth = b.width + 6;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.moveTo(b.origin.x, b.origin.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, b.width / 2);
  } else {
    ctx.strokeStyle = TELEGRAPH;
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
  }
  ctx.beginPath();
  ctx.moveTo(b.origin.x, b.origin.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
  ctx.restore();
}

function radar(f: DrawFrame, world: World): void {
  const ctx = f.ctx;
  for (const w of world.spawners.radar) {
    const pulse = (f.time * 2) % 1;
    ctx.strokeStyle = '#00bfff';
    ctx.lineWidth = 2;
    for (const r of [12, 24 + pulse * 14]) {
      ctx.beginPath();
      ctx.arc(w.pos.x, w.pos.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#00bfff';
    ctx.font = arenaFont(f, 10);
    ctx.textAlign = 'center';
    ctx.fillText(Math.ceil(w.timer).toString(), w.pos.x, w.pos.y + 4);
  }
}

export class ArenaPresenter implements Presenter {
  readonly #sprites: SpriteCache;
  readonly #santa: () => boolean;
  readonly #bossArt: BossArt;

  /** `santa` says whether the player flies the Santa ship, whose red beam enemy beams must not match. */
  constructor(sprites: SpriteCache, santa: () => boolean = () => false) {
    this.#sprites = sprites;
    this.#santa = santa;
    this.#bossArt = new BossArt(sprites);
  }

  reset(): void {
    this.#bossArt.reset();
  }

  draw(f: DrawFrame, world: World): void {
    const pictures = this.#sprites.style === 'futuristic';
    if (pictures) this.#bossArt.begin(f, world);
    for (const hz of world.hazards) hazard(f.ctx, hz, world, pictures && this.#bossArt.hazard(f, hz));
    const santa = this.#santa();
    for (const b of world.beams) beam(f.ctx, b, this.#sprites, santa);
    radar(f, world);
  }
}
