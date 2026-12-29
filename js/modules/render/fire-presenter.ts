/**
 * The fire layer: enemy projectiles, StarBlaster shots, the Nose Beam and
 * the Purple Star wave. Player shots and beams use the hangar's choice: a
 * colour in Modern, a prepared effect in Futuristic. Without one they glow in
 * the decal colour and keep their light core (D-15). In Modern the wave belongs
 * to the SVG layer (`modern-effects-layer.ts`), and the shots and beams to
 * `modern-object-layer.ts` once it is loaded.
 */
import type { DrawnWeapons } from '../../../shared/weapon-loadout.ts';
import { drawnWeapons, fliesSanta, type ShipLook } from '../accounts/ship-look.ts';
import { beamSegments } from '../weapons/nose-beam.ts';
import type { PlayerShot, World } from '../world/types.ts';
import { enemyFireColour, PROJECTILE_COLORS } from './enemy-fire-colours.ts';
import { drawProjectileArt, projectileArt } from './futuristic-projectile-art.ts';
import { drawGift, drawPlayerBeamArt, drawPlayerShotArt, requestPlayerFire, SHOT_BODY } from './player-fire-art.ts';
import { drawProjectileIcon, projectileIcon } from './projectile-icons.ts';
import { dot, type DrawFrame, type Presenter } from './presenter.ts';
import { beamSize } from './ship-layers.ts';
import { drawBeamSegment, drawPlayerShot, WEAPON_COLOUR, type BeamVisualSegment } from './ship-module-painter.ts';
import type { SpriteCache } from './sprite-cache.ts';
import { blasterOf, wingmanLasers, wingmanWeapons } from './wingman-look.ts';

const PROJECTILE_SPRITES = {
  burst: 'projectile-burst',
  meteor: 'projectile-meteor',
  bigMeteor: 'projectile-big-meteor',
  skull: null,
  missile: null,
} as const;

/** One shot in the prepared art of its style; false when the style or the ship has none. */
function shotArt(f: DrawFrame, shot: PlayerShot, { effect, colour }: DrawnWeapons['blaster'], sprites: SpriteCache): boolean {
  if (sprites.style === 'futuristic') return drawPlayerShotArt(f.ctx, sprites, effect, shot, f.time, f.reducedMotion);
  if (sprites.style === 'modern' && effect === 'present') return drawGift(f.ctx, sprites, shot.pos);
  const heading = Math.atan2(shot.vel.y, shot.vel.x);
  return drawProjectileIcon(f.ctx, sprites, 'shot-player', { ...shot.pos, radius: SHOT_BODY, heading }, colour ?? WEAPON_COLOUR.blaster);
}

/** StarBlaster shots of the player and the wingmen: prepared art, else the painter shared with the sandbox. */
function playerShots(f: DrawFrame, world: World, own: DrawnWeapons, sprites: SpriteCache): void {
  for (const shot of world.playerShots) {
    if (shot.dead) continue;
    const blaster = blasterOf(world, shot, own);
    if (shotArt(f, shot, blaster, sprites)) continue;
    drawPlayerShot(f.ctx, shot, blaster.colour, sprites.style, world.config.rules.player.size);
  }
}

function purpleWaves(ctx: CanvasRenderingContext2D, world: World): void {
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

/** Which look each beam has: two beams show both, a single one keeps a random one for its sweep. */
export class BeamSweep {
  /** The look of a single beam for the sweep on screen; null between sweeps. */
  #first: number | null = null;

  looks(count: number, beams: DrawnWeapons['beams']): DrawnWeapons['beams'][number][] {
    if (count === 0) {
      this.#first = null;
      return [];
    }
    this.#first ??= Math.floor(Math.random() * beams.length);
    const first = count > 1 ? 0 : this.#first;
    return Array.from({ length: count }, (_, index) => beams[(first + index) % beams.length] ?? beams[0]);
  }
}

export class FirePresenter implements Presenter {
  readonly #sprites: SpriteCache;
  readonly #look: () => ShipLook;
  readonly #inPage: () => boolean;
  readonly #sweep = new BeamSweep();

  /** `look` reads the ship colours each frame, so a profile change shows at once. `inPage`: Modern shows the fire as page elements. */
  constructor(sprites: SpriteCache, look: () => ShipLook, inPage: () => boolean = () => false) {
    this.#sprites = sprites;
    this.#look = look;
    this.#inPage = inPage;
  }

  draw(f: DrawFrame, world: World): void {
    if (this.#inPage()) return;
    const weapons = drawnWeapons(this.#look(), this.#sprites.style);
    if (this.#sprites.style === 'futuristic') requestPlayerFire(this.#sprites, weapons);
    this.#projectiles(f, world);
    playerShots(f, world, weapons, this.#sprites);
    this.#playerBeams(f, world, weapons);
    if (this.#sprites.style !== 'modern') purpleWaves(f.ctx, world);
  }

  /** The Nose Beam, or the two Dual Laser wing beams; then the lasers of the wingmen. */
  #playerBeams(f: DrawFrame, world: World, { beams }: DrawnWeapons): void {
    const segments = beamSegments(world, f.reducedMotion);
    const looks = this.#sweep.looks(segments.length, beams);
    for (const [index, segment] of segments.entries()) {
      this.#beam(f, world, looks[index] ?? beams[0], segment);
    }
    for (const { role, segment } of wingmanLasers(world)) this.#beam(f, world, wingmanWeapons(role).beams[0], segment);
  }

  #beam(f: DrawFrame, world: World, look: DrawnWeapons['beams'][number], segment: BeamVisualSegment): void {
    if (this.#sprites.style === 'futuristic' && drawPlayerBeamArt(f.ctx, this.#sprites, look.effect, segment, beamSize(world))) return;
    drawBeamSegment(f.ctx, segment, look.colour, this.#sprites.style);
  }

  #projectiles(f: DrawFrame, world: World): void {
    const santa = fliesSanta(this.#look(), this.#sprites.style);
    for (const pr of world.projectiles) {
      if (pr.dead) continue;
      const p = f.at(pr);
      const color = enemyFireColour(PROJECTILE_COLORS[pr.kind], santa);
      const art = this.#sprites.style === 'futuristic' ? projectileArt(pr) : undefined;
      const heading = Math.atan2(pr.vel.y, pr.vel.x);
      if (art !== undefined && drawProjectileArt(f.ctx, this.#sprites, art, { ...p, radius: pr.radius, heading, age: pr.age }, f.reducedMotion)) continue;
      const icon = projectileIcon(pr);
      if (icon !== null && drawProjectileIcon(f.ctx, this.#sprites, icon, { ...p, radius: pr.radius, heading }, color)) continue;
      const name = PROJECTILE_SPRITES[pr.kind];
      const sprite = name === null ? null : this.#sprites.get(name, color, pr.radius * 2.4);
      if (sprite !== null) f.ctx.drawImage(sprite, p.x - pr.radius * 1.2, p.y - pr.radius * 1.2, pr.radius * 2.4, pr.radius * 2.4);
      else {
        dot(f.ctx, p, pr.radius, color);
        dot(f.ctx, p, pr.radius * 0.4, '#ffffff');
      }
    }
  }
}
