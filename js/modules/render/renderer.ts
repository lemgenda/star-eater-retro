/**
 * Canvas 2D renderer. Layer order (guide 8.13): background, hazards,
 * telegraphs, collectables, enemies, bosses, projectiles, player, effects.
 * Colour is never the only cue: telegraphs are dashed and hatched, enemy
 * variants carry pips.
 */
import { lerp } from '../core/math.ts';
import type { Vec2 } from '../core/vec2.ts';
import { beamEnd, isBeamLive, isHazardLive } from '../combat/spawn.ts';
import { isShielded } from '../combat/damage.ts';
import type { BeamState, Body, HazardState, World } from '../world/types.ts';
import type { Effects } from './effects.ts';
import type { SpriteCache } from './sprite-cache.ts';

const PLAYER_COLOR = '#daa520';
const TELEGRAPH = '#ffcc33';
const DANGER = '#ff3355';
const BG = '#05060f';

const COLLECTABLE_COLORS = {
  goldStar: '#ffd700',
  greenStar: '#32cd32',
  blueStar: '#1e90ff',
  purpleStar: '#c77dff',
  redRocket: '#ff5533',
  azureBomb: '#00bfff',
} as const;

const PROJECTILE_COLORS = {
  burst: '#ff6b6b',
  meteor: '#ff9f43',
  bigMeteor: '#ff7f11',
  skull: '#e0e0e0',
  missile: '#ff4d6d',
} as const;

interface Star {
  x: number;
  y: number;
  r: number;
  speed: number;
}

export class Renderer {
  readonly #canvas: HTMLCanvasElement;
  readonly #ctx: CanvasRenderingContext2D;
  readonly #sprites: SpriteCache;
  readonly #effects: Effects;
  readonly #stars: Star[];
  readonly #observer: ResizeObserver;
  #time = 0;
  reducedMotion = false;

  constructor(canvas: HTMLCanvasElement, sprites: SpriteCache, effects: Effects) {
    const ctx = canvas.getContext('2d');
    if (ctx === null) throw new Error('Canvas 2D is not available');
    this.#canvas = canvas;
    this.#ctx = ctx;
    this.#sprites = sprites;
    this.#effects = effects;
    this.#stars = Array.from({ length: 90 }, () => ({
      x: Math.random() * 1280,
      y: Math.random() * 720,
      r: Math.random() * 1.5 + 0.3,
      speed: Math.random() * 12 + 4,
    }));
    this.#observer = new ResizeObserver(() => {
      this.#resize();
    });
    this.#observer.observe(canvas);
    this.#resize();
  }

  #resize(): void {
    const dpr = globalThis.devicePixelRatio || 1;
    const rect = this.#canvas.getBoundingClientRect();
    this.#canvas.width = Math.max(1, Math.round(rect.width * dpr));
    this.#canvas.height = Math.max(1, Math.round(rect.height * dpr));
  }

  dispose(): void {
    this.#observer.disconnect();
  }

  render(world: World | null, alpha: number, frameDt: number): void {
    this.#time += frameDt;
    this.#effects.update(frameDt);
    const ctx = this.#ctx;
    const w = world?.config.rules.arena.width ?? 1280;
    const h = world?.config.rules.arena.height ?? 720;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, this.#canvas.width, this.#canvas.height);
    const s = Math.min(this.#canvas.width / w, this.#canvas.height / h);
    const ox = (this.#canvas.width - w * s) / 2;
    const oy = (this.#canvas.height - h * s) / 2;
    let sx = 0;
    let sy = 0;
    if (this.#effects.shake > 0 && !this.reducedMotion) {
      sx = (Math.random() * 2 - 1) * 10 * this.#effects.shake;
      sy = (Math.random() * 2 - 1) * 10 * this.#effects.shake;
    }
    ctx.setTransform(s, 0, 0, s, ox + sx * s, oy + sy * s);
    this.#background(w, h, frameDt);
    if (world === null) return;
    const at = (b: Body): Vec2 => ({ x: lerp(b.prev.x, b.pos.x, alpha), y: lerp(b.prev.y, b.pos.y, alpha) });
    for (const hz of world.hazards) this.#hazard(hz, world);
    for (const beam of world.beams) this.#beam(beam);
    this.#radar(world);
    this.#collectables(world);
    this.#enemies(world, at);
    this.#bosses(world, at);
    this.#projectiles(world, at);
    this.#player(world, at(world.player));
    this.#fx();
    if (this.#effects.hitTint > 0) {
      ctx.fillStyle = `rgba(255, 40, 60, ${0.18 * this.#effects.hitTint})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (world.player.warped > 0) {
      ctx.strokeStyle = '#c77dff';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
    }
  }

  #background(w: number, h: number, dt: number): void {
    const ctx = this.#ctx;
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
    ctx.fillStyle = '#c8d0ff';
    for (const star of this.#stars) {
      if (!this.reducedMotion) star.y = (star.y + star.speed * dt) % h;
      ctx.fillRect(star.x, star.y, star.r, star.r);
    }
  }

  #hatch(path: () => void, color: string): void {
    const ctx = this.#ctx;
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

  #hazard(hz: HazardState, world: World): void {
    const ctx = this.#ctx;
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
      this.#hatch(path, color);
    }
    ctx.setLineDash(live ? [] : [10, 8]);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    path();
    ctx.stroke();
    ctx.setLineDash([]);
  }

  #beam(beam: BeamState): void {
    if (beam.dead) return;
    const ctx = this.#ctx;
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

  #radar(world: World): void {
    const ctx = this.#ctx;
    for (const w of world.spawners.radar) {
      const pulse = (this.#time * 2) % 1;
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

  #collectables(world: World): void {
    const ctx = this.#ctx;
    const blinkLast = world.config.rules.collectables.blinkLast;
    for (const c of world.collectables) {
      if (c.dead) continue;
      if (c.life < blinkLast && Math.floor(this.#time * 4) % 2 === 0) continue;
      const def = world.config.rules.collectables.kinds[c.kind];
      const size = def.radius * 2.4;
      const sprite = this.#sprites.get(def.sprite, COLLECTABLE_COLORS[c.kind], size);
      ctx.globalAlpha = c.fadeIn > 0 ? 0.4 : 1;
      if (sprite !== null) ctx.drawImage(sprite, c.pos.x - size / 2, c.pos.y - size / 2, size, size);
      else this.#dot(c.pos, def.radius, COLLECTABLE_COLORS[c.kind]);
      ctx.globalAlpha = 1;
    }
  }

  #dot(p: Vec2, r: number, color: string): void {
    const ctx = this.#ctx;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  #enemies(world: World, at: (b: Body) => Vec2): void {
    const ctx = this.#ctx;
    for (const e of world.enemies) {
      if (e.dead) continue;
      const p = at(e);
      if (e.spawning > 0) {
        const t = 1 - e.spawning / world.config.rules.levelFlow.portal;
        ctx.strokeStyle = '#8888ff';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, e.def.size * (0.3 + t * 0.4), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        continue;
      }
      const frozen = e.frozen > 0 || world.freeze > 0;
      const color = frozen ? '#9fdfff' : e.def.color;
      const sprite = this.#sprites.get(e.def.sprite, color, e.def.size);
      ctx.save();
      ctx.translate(p.x, p.y);
      if (e.attack.phase === 'windup') {
        ctx.strokeStyle = TELEGRAPH;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, e.def.size * 0.65, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        if (e.attack.chosen === 'ram') {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(e.attack.aim) * 60, Math.sin(e.attack.aim) * 60);
          ctx.stroke();
        }
      }
      // The Font Awesome vehicle sprites point along +x, matching angle 0.
      ctx.rotate(e.heading);
      if (sprite !== null) ctx.drawImage(sprite, -e.def.size / 2, -e.def.size / 2, e.def.size, e.def.size);
      else this.#dot({ x: 0, y: 0 }, e.def.size / 2, color);
      ctx.restore();
      // Variant pips: a non-colour cue (spec 9.1).
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < e.def.pips; i++) {
        ctx.fillRect(p.x - (e.def.pips * 6) / 2 + i * 6, p.y + e.def.size / 2 + 3, 4, 4);
      }
    }
  }

  #bosses(world: World, at: (b: Body) => Vec2): void {
    const ctx = this.#ctx;
    for (const b of world.bosses) {
      if (b.dead) continue;
      const p = at(b);
      ctx.save();
      if (b.move.fade > 0) ctx.globalAlpha = 0.35;
      if (b.vulnerable > 0) {
        const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, b.def.size * 0.7);
        g.addColorStop(0, 'rgba(255,255,180,0.9)');
        g.addColorStop(1, 'rgba(255,255,180,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, b.def.size * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      const colors = ['#20b2aa', '#c0c0c0', '#1e90ff', '#ff69b4'];
      const color = b.def.id === 'cosmicHorror' ? (colors[Math.floor(this.#time / 2) % colors.length] ?? b.def.color) : b.def.color;
      const sprite = this.#sprites.get(b.def.sprite, color, b.def.size);
      if (sprite !== null) ctx.drawImage(sprite, p.x - b.def.size / 2, p.y - b.def.size / 2, b.def.size, b.def.size);
      else this.#dot(p, b.def.size / 2, color);
      if (b.transition > 0) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, b.def.size * 0.6, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    for (const eye of world.eyes) {
      if (eye.dead) continue;
      this.#dot(eye.pos, 16, '#ffffff');
      this.#dot(eye.pos, 7, '#c77dff');
    }
  }

  #projectiles(world: World, at: (b: Body) => Vec2): void {
    for (const pr of world.projectiles) {
      if (pr.dead) continue;
      const p = at(pr);
      const color = PROJECTILE_COLORS[pr.kind];
      const name = pr.kind === 'burst' ? 'projectile-burst' : pr.kind === 'meteor' ? 'projectile-meteor' : pr.kind === 'bigMeteor' ? 'projectile-big-meteor' : null;
      const sprite = name === null ? null : this.#sprites.get(name, color, pr.radius * 2.4);
      if (sprite !== null) this.#ctx.drawImage(sprite, p.x - pr.radius * 1.2, p.y - pr.radius * 1.2, pr.radius * 2.4, pr.radius * 2.4);
      else {
        this.#dot(p, pr.radius, color);
        this.#dot(p, pr.radius * 0.4, '#ffffff');
      }
    }
  }

  #player(world: World, p: Vec2): void {
    const ctx = this.#ctx;
    const pl = world.player;
    const rules = world.config.rules;
    const blinking = pl.sinceHit < rules.player.invulnerability && Math.floor(this.#time * 5) % 2 === 0;
    if (pl.lives <= 0) return;
    if (world.powers.ring !== null) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, world.powers.ring.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (pl.starPower > 0 || pl.glow > 0) {
      const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 40);
      g.addColorStop(0, pl.starPower > 0 ? 'rgba(30,144,255,0.8)' : 'rgba(255,255,255,0.6)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 40, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!blinking) {
      const size = rules.player.size;
      const sprite = this.#sprites.get('player-avatar', PLAYER_COLOR, size);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(pl.facing);
      if (sprite !== null) ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
      else this.#dot({ x: 0, y: 0 }, rules.player.hurtRadius, PLAYER_COLOR);
      ctx.restore();
    }
    if (isShielded(world)) {
      const r = rules.powerups.shield.radius + Math.sin(this.#time * 6) * 2;
      ctx.strokeStyle = '#32cd32';
      ctx.lineWidth = 3;
      ctx.fillStyle = 'rgba(50, 205, 50, 0.15)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  #fx(): void {
    const ctx = this.#ctx;
    for (const pt of this.#effects.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    ctx.font = '12px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    for (const pop of this.#effects.popups) {
      ctx.globalAlpha = Math.min(1, pop.life * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }
}
