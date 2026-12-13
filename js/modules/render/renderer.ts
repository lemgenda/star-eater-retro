/**
 * Canvas 2D renderer. Layer order (guide 8.13): background, hazards,
 * telegraphs, collectables, enemies, bosses, projectiles, player, effects.
 * Colour is never the only cue: telegraphs are dashed and hatched, enemy
 * variants carry pips.
 */
import { drawFallbackRing, drawFlyers, drawRareMarkers } from './arena-cues.ts';
import { lerp } from '../core/math.ts';
import type { Vec2 } from '../core/vec2.ts';
import { beamEnd, isBeamLive, isHazardLive } from '../combat/spawn.ts';
import { beamSegments } from '../weapons/nose-beam.ts';
import { isShielded } from '../combat/damage.ts';
import { bossDef } from '../config/game-config.ts';
import { turnToward, wrapAngle } from '../core/math.ts';
import type { BeamState, Body, BossState, EntityId, HazardState, World } from '../world/types.ts';
import { CollectablePainter } from './collectable-painter.ts';
import type { Effects } from './effects.ts';
import { Exhaust, type ExhaustSource } from './exhaust.ts';
import { PlayerPainter } from './player-painter.ts';
import type { ShipLook } from '../accounts/ship-look.ts';
import type { SpriteCache } from './sprite-cache.ts';

const TELEGRAPH = '#ffcc33';
/** Radians per second a boss's facing can turn toward its motion. */
const BOSS_TURN_RATE = 4;
const DANGER = '#ff3355';

const PROJECTILE_COLORS = {
  burst: '#ff6b6b',
  meteor: '#ff9f43',
  bigMeteor: '#ff7f11',
  skull: '#e0e0e0',
  missile: '#ff4d6d',
} as const;

/**
 * Opacity of the white boss-defeat flash. Full by default: the flash is
 * part of the game's feel. A player who opts in to Reduced motion gets a
 * soft glow instead (WCAG 2.3.3); the system setting is not followed.
 */
export const flashAlpha = (flash: number, reducedMotion: boolean): number => (reducedMotion ? 0.15 : 0.55) * flash;

export class Renderer {
  readonly #canvas: HTMLCanvasElement;
  readonly #ctx: CanvasRenderingContext2D;
  readonly #sprites: SpriteCache;
  readonly #effects: Effects;
  readonly #exhaust = new Exhaust();
  readonly #painter: PlayerPainter;
  readonly #pickups: CollectablePainter;
  readonly #bossHeadings = new Map<EntityId, { heading: number; last: Vec2 }>();
  readonly #observer: ResizeObserver;
  #time = 0;
  #reducedMotion = false;

  get reducedMotion(): boolean {
    return this.#reducedMotion;
  }

  set reducedMotion(value: boolean) {
    this.#reducedMotion = value;
    this.#exhaust.reducedMotion = value;
  }

  constructor(canvas: HTMLCanvasElement, sprites: SpriteCache, effects: Effects, look: () => ShipLook) {
    const ctx = canvas.getContext('2d');
    if (ctx === null) throw new Error('Canvas 2D is not available');
    this.#canvas = canvas;
    this.#ctx = ctx;
    this.#sprites = sprites;
    this.#effects = effects;
    this.#painter = new PlayerPainter(sprites, this.#exhaust, look);
    this.#pickups = new CollectablePainter(sprites);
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
    ctx.clearRect(0, 0, this.#canvas.width, this.#canvas.height);
    const s = Math.min(this.#canvas.width / w, this.#canvas.height / h);
    const ox = (this.#canvas.width - w * s) / 2;
    const oy = (this.#canvas.height - h * s) / 2;
    let sx = 0;
    let sy = 0;
    if (this.#effects.shake > 0 && !this.#reducedMotion) {
      sx = (Math.random() * 2 - 1) * 10 * this.#effects.shake;
      sy = (Math.random() * 2 - 1) * 10 * this.#effects.shake;
    }
    ctx.setTransform(s, 0, 0, s, ox + sx * s, oy + sy * s);
    this.#background(w, h);
    if (world === null) {
      this.#exhaust.clear();
      this.#painter.reset();
      return;
    }
    if (frameDt > 0) this.#exhaust.update(this.#exhaustSource(world, alpha), frameDt);
    const at = (b: Body): Vec2 => ({ x: lerp(b.prev.x, b.pos.x, alpha), y: lerp(b.prev.y, b.pos.y, alpha) });
    for (const hz of world.hazards) this.#hazard(hz, world);
    for (const beam of world.beams) this.#beam(beam);
    this.#radar(world);
    this.#collectables(world);
    this.#enemies(world, at);
    this.#bosses(world, at, frameDt);
    this.#wrecks(world);
    this.#projectiles(world, at);
    this.#playerShots(world);
    this.#noseBeam(world);
    this.#purpleWaves(world);
    const ship = at(world.player);
    this.#player(world, ship);
    this.#fx();
    drawFlyers(ctx, this.#effects.flyers, ship);
    drawRareMarkers(ctx, world, this.#time, this.#reducedMotion);
    drawFallbackRing(ctx, world, w, h);
    if (this.#effects.hitTint > 0) {
      ctx.fillStyle = `rgba(255, 40, 60, ${0.18 * this.#effects.hitTint})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (this.#effects.flash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha(this.#effects.flash, this.#reducedMotion)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (world.player.warped > 0) {
      ctx.strokeStyle = '#c77dff';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
    }
  }

  #exhaustSource(world: World, alpha: number): ExhaustSource | null {
    const pl = world.player;
    if (pl.lives <= 0 || world.flow.phase === 'gameOver' || world.flow.phase === 'victory') return null;
    return {
      pos: { x: lerp(pl.prev.x, pl.pos.x, alpha), y: lerp(pl.prev.y, pl.pos.y, alpha) },
      vel: pl.vel,
      facing: pl.facing,
      thrust: pl.thrust,
      nozzle: world.config.rules.player.size * 0.42,
      gravity: world.config.rules.physics.gravity,
    };
  }

  /** The grid only: the starfield is CSS layers behind the transparent canvas. */
  #background(w: number, h: number): void {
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
    const rules = world.config.rules.collectables;
    for (const c of world.collectables) {
      if (c.dead) continue;
      if (c.life < rules.blinkLast && Math.floor(this.#time * 4) % 2 === 0) continue;
      const def = rules.kinds[c.kind];
      this.#pickups.draw(this.#ctx, c, def.radius, def.sprite, this.#reducedMotion);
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

  /** Where a boss is drawn: during its intro it swoops in from above the arena. */
  #bossDrawPos(world: World, b: BossState, p: Vec2): Vec2 {
    if (world.flow.phase !== 'bossIntro' || this.#reducedMotion) return p;
    const total = world.config.rules.levelFlow.bossIntro;
    const t = Math.min(1, Math.max(0, 1 - world.flow.timer / total));
    const e = 1 - (1 - t) ** 3;
    const startY = -b.def.size;
    return { x: p.x + Math.sin(t * Math.PI) * 60, y: startY + (p.y - startY) * e };
  }

  /**
   * Smoothed facing from on-screen motion. A boss sprite faces down the
   * screen (toward the player) at rest, so its bottom edge leads.
   */
  #bossHeading(b: BossState, p: Vec2, dt: number): number {
    const entry = this.#bossHeadings.get(b.id);
    if (entry === undefined) {
      this.#bossHeadings.set(b.id, { heading: Math.PI / 2, last: { ...p } });
      return 0;
    }
    const dx = p.x - entry.last.x;
    const dy = p.y - entry.last.y;
    if (dt > 0 && Math.hypot(dx, dy) / dt > 12) {
      entry.heading = wrapAngle(turnToward(entry.heading, Math.atan2(dy, dx), BOSS_TURN_RATE * dt));
    }
    entry.last = { ...p };
    return entry.heading - Math.PI / 2;
  }

  #bosses(world: World, at: (b: Body) => Vec2, dt: number): void {
    const ctx = this.#ctx;
    if (world.bosses.length === 0) this.#bossHeadings.clear();
    for (const b of world.bosses) {
      if (b.dead) continue;
      const p = this.#bossDrawPos(world, b, at(b));
      const angle = this.#reducedMotion ? 0 : this.#bossHeading(b, p, dt);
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
      ctx.translate(p.x, p.y);
      ctx.rotate(angle);
      if (sprite !== null) ctx.drawImage(sprite, -b.def.size / 2, -b.def.size / 2, b.def.size, b.def.size);
      else this.#dot({ x: 0, y: 0 }, b.def.size / 2, color);
      ctx.rotate(-angle);
      if (b.transition > 0) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, b.def.size * 0.6, 0, Math.PI * 2);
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

  /** StarBlaster shots: short orange tracers with a hot white core. */
  #playerShots(world: World): void {
    const ctx = this.#ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const shot of world.playerShots) {
      if (shot.dead) continue;
      const speed = Math.hypot(shot.vel.x, shot.vel.y) || 1;
      const tail = { x: shot.pos.x - (shot.vel.x / speed) * 14, y: shot.pos.y - (shot.vel.y / speed) * 14 };
      ctx.strokeStyle = 'rgba(255, 159, 28, 0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(shot.pos.x, shot.pos.y);
      ctx.stroke();
      ctx.strokeStyle = '#fff6c8';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Nose Beam and Dual Laser wing beams: a steady magenta glow with a white core, never flashing. */
  #noseBeam(world: World): void {
    const segments = beamSegments(world);
    if (segments.length === 0) return;
    const ctx = this.#ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const s of segments) {
      ctx.beginPath();
      ctx.moveTo(s.from.x, s.from.y);
      ctx.lineTo(s.to.x, s.to.y);
      ctx.strokeStyle = 'rgba(255, 79, 216, 0.45)';
      ctx.lineWidth = s.width + 8;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 79, 216, 0.9)';
      ctx.lineWidth = s.width;
      ctx.stroke();
      ctx.strokeStyle = '#fff0fb';
      ctx.lineWidth = Math.max(2, s.width / 3);
      ctx.stroke();
    }
    ctx.restore();
  }

  #player(world: World, p: Vec2): void {
    const ctx = this.#ctx;
    const pl = world.player;
    const rules = world.config.rules;
    if (pl.lives <= 0) return;
    if (world.powers.ring !== null) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, world.powers.ring.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    const blinking = pl.sinceHit < rules.player.invulnerability && Math.floor(this.#time * 5) % 2 === 0;
    const frame = { ctx, time: this.#time, reducedMotion: this.#reducedMotion };
    this.#painter.draw(frame, world, p, blinking);
    if (isShielded(world)) {
      const shield = world.powers.shield;
      const left = shield.status === 'active' ? shield.remaining : Infinity;
      this.#painter.shield(frame, p, rules.powerups.shield.radius, left);
    }
  }

  #purpleWaves(world: World): void {
    const ctx = this.#ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const wave of world.purpleWaves) {
      const { x, y } = wave.origin;
      const r = wave.radius;
      const fade = 1 - r / wave.maxRadius;
      const inner = Math.max(0, r - 70);
      const g = ctx.createRadialGradient(x, y, inner, x, y, r + 4);
      g.addColorStop(0, 'rgba(199, 125, 255, 0)');
      g.addColorStop(0.75, `rgba(199, 125, 255, ${0.35 + 0.3 * fade})`);
      g.addColorStop(0.95, `rgba(255, 235, 255, ${0.8 * (0.4 + 0.6 * fade)})`);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 + 0.5 * fade})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  #wrecks(world: World): void {
    const ctx = this.#ctx;
    for (const w of this.#effects.wrecks) {
      const def = bossDef(world.config, w.boss);
      const t = w.age / w.duration;
      const size = w.size * (1 - 0.6 * t * t);
      const hot = Math.floor(w.age * 5) % 2 === 0;
      const sprite = this.#sprites.get(def.sprite, hot ? '#ffffff' : def.color, size);
      ctx.save();
      ctx.translate(w.x + (this.#reducedMotion ? 0 : (Math.random() - 0.5) * 6 * t), w.y);
      ctx.rotate(this.#reducedMotion ? 0 : w.age * w.age * 4);
      ctx.globalAlpha = 1 - t * 0.5;
      if (sprite !== null) ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
      else this.#dot({ x: 0, y: 0 }, size / 2, def.color);
      ctx.restore();
    }
  }

  #fx(): void {
    const ctx = this.#ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const ring of this.#effects.rings) {
      const t = 1 - ring.life / ring.max;
      const eased = 1 - (1 - t) * (1 - t);
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = ring.width * (1 - t * 0.6);
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.from + (ring.to - ring.from) * eased, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    for (const pt of this.#effects.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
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
