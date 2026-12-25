/**
 * The game's own arena for the sandbox: enemies, their beams, hazards,
 * explosions, exhaust and score popups. The sandbox keeps its simple bots and
 * controls; this module copies them into a real game world and lets the
 * game's presenters draw it.
 */
import type { ShipLook } from '../js/modules/accounts/ship-look.ts';
import { drawnWeapons, fliesSanta } from '../js/modules/accounts/ship-look.ts';
import { loadConfig } from '../js/modules/config/game-config.ts';
import type { EnemyDef } from '../js/modules/config/schemas.ts';
import { spawnBeam, spawnHazard } from '../js/modules/combat/spawn.ts';
import { createEnemy } from '../js/modules/enemies/enemy-factory.ts';
import { ArenaPresenter, drawGrid } from '../js/modules/render/arena-presenter.ts';
import { BlastPresenter } from '../js/modules/render/blast-presenter.ts';
import { Effects } from '../js/modules/render/effects.ts';
import { EntityPresenter } from '../js/modules/render/entity-presenter.ts';
import { Exhaust } from '../js/modules/render/exhaust.ts';
import type { EffectView } from '../js/modules/render/modern-effect-boxes.ts';
import { effectsOver, effectsUnder } from '../js/modules/render/modern-effect-views.ts';
import { ModernEffectsLayer } from '../js/modules/render/modern-effects-layer.ts';
import { sparkViews, starPowerViews } from '../js/modules/render/modern-ship-effects.ts';
import { OverlayPresenter } from '../js/modules/render/overlay-presenter.ts';
import type { DrawFrame } from '../js/modules/render/presenter.ts';
import { drawFlame, drawStarPower } from '../js/modules/render/ship-light-painter.ts';
import type { SpriteCache } from '../js/modules/render/sprite-cache.ts';
import { startRun } from '../js/modules/simulation/simulation.ts';
import type { EnemyState, ProjectileKind, World } from '../js/modules/world/types.ts';
import { PIXEL_ANIMATION_FPS, pixelGridOf } from '../shared/visual-styles.ts';

/** A bot of the sandbox, as far as its picture needs it. */
export interface SandboxBot {
  readonly x: number;
  readonly y: number;
  /** Seconds to its next attack. */
  readonly cd: number;
  readonly beam: boolean;
}

/** An obstacle of the sandbox. */
export type SandboxObstacle = { readonly state: 'live' | 'telegraph' | 'expired' } & (
  | { readonly type: 'circle'; readonly x: number; readonly y: number; readonly radius: number }
  | { readonly type: 'rect'; readonly x: number; readonly y: number; readonly width: number; readonly height: number }
  | { readonly type: 'band'; readonly y: number; readonly height: number; readonly gapX: number; readonly gapWidth: number }
);

export interface SandboxShip {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly angle: number;
}

/** Everything the sandbox says about one frame. */
export interface ArenaFrame {
  readonly time: number;
  readonly dt: number;
  readonly width: number;
  readonly height: number;
  readonly thrust: number;
  readonly starPower: boolean;
  readonly bots: readonly SandboxBot[];
  readonly obstacles: readonly SandboxObstacle[];
  /** Id of the enemy the bots look like; null shows a different one for each. */
  readonly enemy: string | null;
}

/** Seconds a bot warns before it attacks. */
const WINDUP = 0.5;
/** Each spark in the page is an element, as in `player-presenter.ts`. */
const PAGE_SPARKS = 0.3;
const FOREVER = 1e6;

const config = loadConfig();
export const ENEMY_IDS: readonly string[] = config.enemiesByIndex.map((def) => def.id);
/** The ship is as large as in the game. */
export const SHIP_SIZE = config.rules.player.size;

export class GameArena {
  readonly #world: World = startRun(config, { seed: 1, mode: 'campaign', assist: false, startLevel: 1 });
  readonly #fx = new Effects();
  readonly #exhaust = new Exhaust();
  readonly #sprites: SpriteCache;
  readonly #ctx: CanvasRenderingContext2D;
  readonly #enemies = new WeakMap<SandboxBot, EnemyState>();
  readonly #arena: ArenaPresenter;
  readonly #blasts: BlastPresenter;
  readonly #entities: EntityPresenter;
  readonly #overlay: OverlayPresenter;
  readonly #page: ModernEffectsLayer;
  #frame: ArenaFrame | null = null;

  /** `above` is the element Modern shows its popups and flashes over. */
  constructor(ctx: CanvasRenderingContext2D, sprites: SpriteCache, above: HTMLCanvasElement, look: () => ShipLook) {
    this.#ctx = ctx;
    this.#sprites = sprites;
    this.#arena = new ArenaPresenter(sprites, () => fliesSanta(look(), sprites.style));
    this.#blasts = new BlastPresenter(sprites, this.#fx);
    this.#entities = new EntityPresenter(sprites);
    this.#overlay = new OverlayPresenter(this.#fx, () => sprites.style === 'modern');
    this.#page = new ModernEffectsLayer(above, look);
    this.#fx.connect(this.#world.events, () => this.#world.player.pos, () => drawnWeapons(look(), sprites.style));
  }

  get #modern(): boolean {
    return this.#sprites.style === 'modern';
  }

  /** Arena units per canvas pixel in the style on show. */
  get grid(): number {
    return pixelGridOf(this.#sprites.style) ?? 1;
  }

  /** The time pictures move by: Retro moves in whole steps. */
  pictureTime(time: number): number {
    return this.grid === 1 ? time : Math.floor(time * PIXEL_ANIMATION_FPS) / PIXEL_ANIMATION_FPS;
  }

  /** How far a hit shakes the picture now. */
  shake(): { readonly x: number; readonly y: number } {
    const reach = 10 * this.#fx.shake;
    return { x: (Math.random() * 2 - 1) * reach, y: (Math.random() * 2 - 1) * reach };
  }

  fired(x: number, y: number, angle: number): void {
    this.#world.events.emit('weapon:fired', { weapon: 'starBlaster', pos: { x, y }, angle });
  }

  shotHit(x: number, y: number, heading: number): void {
    this.#world.events.emit('shot:hit', { target: 'enemy', pos: { x, y }, heading });
  }

  enemyShotHit(x: number, y: number, heading: number, kind: ProjectileKind, skin: string | null): void {
    this.#world.events.emit('projectile:hit', { kind, skin, radius: config.rules.projectiles[`${kind}Radius`], pos: { x, y }, heading });
  }

  shipHit(): void {
    this.#world.events.emit('player:hit', { livesLeft: 1, source: 'projectile', hullDestroyed: false });
  }

  killed(bot: SandboxBot): void {
    const def = this.#enemies.get(bot)?.def ?? this.#def(0, null);
    this.#world.events.emit('enemy:killed', { id: 0, type: def.id, points: def.points, cause: 'starBlaster', pos: { x: bot.x, y: bot.y } });
  }

  update(frame: ArenaFrame, ship: SandboxShip): void {
    this.#frame = frame;
    const { player } = this.#world;
    player.pos = { x: ship.x, y: ship.y };
    player.prev = { ...player.pos };
    this.#fx.update(frame.dt);
    this.#exhaust.density = this.#modern ? PAGE_SPARKS : 1;
    this.#exhaust.update({
      pos: player.pos,
      vel: { x: ship.vx, y: ship.vy },
      facing: ship.angle,
      thrust: frame.thrust,
      nozzle: SHIP_SIZE * 0.42,
      gravity: config.rules.physics.gravity,
    }, frame.dt);
    this.#world.beams.length = 0;
    this.#world.hazards.length = 0;
    this.#world.enemies.length = 0;
    for (const [index, bot] of frame.bots.entries()) this.#place(bot, index, frame);
    for (const obstacle of frame.obstacles) this.#obstacle(obstacle);
  }

  /** What the game draws under the shots and the ship. */
  drawBack(): void {
    const f = this.#drawFrame();
    drawGrid(f.ctx, f.width, f.height);
    this.#arena.draw(f, this.#world);
    this.#blasts.draw(f);
    this.#entities.draw(f, this.#world);
  }

  /** The light and the sparks right under the ship; Modern has them in the page. */
  drawBehindShip(): void {
    if (this.#modern) return;
    const f = this.#drawFrame();
    if (this.#frame?.starPower === true) drawStarPower(f, this.#world.player.pos, FOREVER, SHIP_SIZE);
    drawFlame(f, this.#exhaust);
  }

  /** What lies over everything: popups, sprays and the tint of a hit. */
  drawFront(): void {
    const f = this.#drawFrame();
    this.#overlay.draw(f, this.#world);
    this.#page.render(this.#modern ? this.#world : null, this.#fx, f.width, f.height, f.time, false);
  }

  /** Shapes of Modern under the ship. */
  viewsUnder(): EffectView[] {
    if (!this.#modern || this.#frame === null) return [];
    const light = this.#frame.starPower ? starPowerViews(this.#world.player.pos, FOREVER, SHIP_SIZE, { time: this.#frame.time, reducedMotion: false }) : [];
    return [...effectsUnder(this.#fx, false), ...light, ...sparkViews(this.#exhaust)];
  }

  /** Shapes of Modern over the ship. */
  viewsOver(): EffectView[] {
    return this.#modern ? effectsOver(this.#fx, false) : [];
  }

  #drawFrame(): DrawFrame {
    if (this.#frame === null) throw new Error('The sandbox arena draws before its first update');
    const { time, dt, width, height } = this.#frame;
    const common = { ctx: this.#ctx, time: this.pictureTime(time), dt, width, height, reducedMotion: false, at: (body: { readonly pos: { x: number; y: number } }) => body.pos };
    return this.grid === 1 ? common : { ...common, grid: this.grid };
  }

  #def(index: number, id: string | null): EnemyDef {
    const all = config.enemiesByIndex;
    const def = all.find((enemy) => enemy.id === id) ?? all[index % all.length];
    if (def === undefined) throw new Error('The game has no enemies');
    return def;
  }

  /** Puts the enemy of a bot into the world, turned to the ship. */
  #place(bot: SandboxBot, index: number, frame: ArenaFrame): void {
    const world = this.#world;
    const known = this.#enemies.get(bot);
    const def = known !== undefined && frame.enemy === null ? known.def : this.#def(index, frame.enemy);
    let enemy = known;
    if (enemy?.def === def) world.enemies.push(enemy);
    else {
      enemy = createEnemy(world, def, bot, { hpScale: 1, speed: 1, cooldown: 1, points: 1 }, false);
      // A bot is there at once, without a portal.
      enemy.spawning = 0;
      this.#enemies.set(bot, enemy);
    }
    const { pos } = world.player;
    const angle = Math.atan2(pos.y - bot.y, pos.x - bot.x);
    enemy.pos = { x: bot.x, y: bot.y };
    enemy.heading = angle;
    enemy.attack.aim = angle;
    enemy.attack.phase = !bot.beam && bot.cd <= WINDUP ? 'windup' : 'idle';
    if (!bot.beam) return;
    spawnBeam(world, {
      kind: 'enemy', owner: enemy.id, ownerIsBoss: false, skin: def.sprite, origin: enemy.pos, angle,
      length: Math.hypot(pos.x - bot.x, pos.y - bot.y), width: BEAM_WIDTH, hitWidth: BEAM_WIDTH, telegraph: 0, active: FOREVER,
    });
  }

  /** An expired obstacle is gone in the game, so it is not drawn. */
  #obstacle(o: SandboxObstacle): void {
    if (o.state === 'expired') return;
    const shape = o.type === 'circle'
      ? { type: o.type, x: o.x, y: o.y, r: o.radius }
      : o.type === 'rect'
        ? { type: o.type, x: o.x, y: o.y, w: o.width, h: o.height }
        : { type: o.type, y: o.y, h: o.height, gapX: o.gapX, gapW: o.gapWidth };
    spawnHazard(this.#world, { kind: 'laserLane', owner: 0, shape, telegraph: o.state === 'live' ? 0 : FOREVER, active: FOREVER });
  }
}

/** Width of an enemy's beam in the game. */
const BEAM_WIDTH = config.enemiesByIndex.map((def) => def.attack).find((attack) => attack.kind === 'beam')?.width ?? 0;
