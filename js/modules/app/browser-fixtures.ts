/**
 * Fixed scenes for the browser check (`scripts/validate-browser.ts`): a run
 * with one of everything on the screen, a boss flash and a wreck. `main.ts`
 * installs them only in the browser-test build.
 */
import { spawnProjectile } from '../combat/spawn.ts';
import type { ShipLook } from '../accounts/ship-look.ts';
import type { Effects } from '../render/effects.ts';
import type { Renderer } from '../render/renderer.ts';
import { shipLayers } from '../render/ship-layers.ts';
import type { SpriteCache } from '../render/sprite-cache.ts';
import type { Cutscene } from '../ui/cutscene.ts';
import type { Hud } from '../ui/hud.ts';
import type { MissionPanel } from '../ui/mission-panel.ts';
import type { GameSession } from './game-session.ts';

interface Stage {
  readonly session: GameSession;
  readonly sprites: SpriteCache;
  readonly effects: Effects;
  readonly renderer: Renderer;
  readonly hud: Hud;
  readonly missionPanel: MissionPanel;
  readonly cutscene: Cutscene;
  /** The ship as it is drawn now, the one of Santa included. */
  readonly flownLook: () => ShipLook;
}

export function installBrowserFixtures({ session, sprites, effects, renderer, hud, missionPanel, cutscene, flownLook }: Stage): void {
  const applyFixture = (requestedRank: number): void => {
    const world = session.world;
    if (world === null) throw new Error('A browser fixture requires an active run');
    const { masteryRanks, masteryRankExponent } = world.config.arsenal;
    const rank = Math.max(1, Math.min(masteryRanks, Math.floor(requestedRank)));
    const usesFor = (tracks: Readonly<Record<string, { readonly milestone: number }>>): number =>
      Math.ceil(Math.max(...Object.values(tracks).map((track) => track.milestone)) * (rank / masteryRanks) ** masteryRankExponent);
    world.run.mode = 'endless';
    world.run.mastery.counters.blasterShots = usesFor(world.config.arsenal.starBlaster.stats);
    world.run.mastery.counters.beamEnergy = usesFor(world.config.arsenal.noseBeam.stats);
    world.run.mastery.counters.ionPulses = usesFor(world.config.arsenal.ionPulse.stats);
    world.run.mastery.counters.shieldSeconds = usesFor(world.config.arsenal.shieldCapacitor.stats);
    world.run.mastery.counters.thrustSeconds = usesFor(world.config.arsenal.rearJets.stats);
    world.run.components.structuralIntegrity = Math.ceil(world.config.endless.components.structuralIntegrity.steps * rank / world.config.arsenal.masteryRanks);
    world.flow.phase = 'active';
    world.flow.timer = 0;
    world.player.lives = 1;
    world.player.health = { shield: 76, shieldMax: 100, shieldRegen: 2, hull: 82, hullMax: 100, contactGrace: 0 };
    world.player.sinceHit = Infinity;
    world.player.starPower = 0;
    world.player.thrust = 1;
    world.player.braking = 1;
    world.player.vel = { x: 65, y: -35 };
    world.run.arsenal.blaster = true;
    world.run.arsenal.capacity = 100;
    world.run.arsenal.bullets = 76;
    world.run.arsenal.cooldown = 0.12;
    world.run.arsenal.alienLaser = true;
    world.run.arsenal.energyCapacity = 100;
    world.run.arsenal.energy = 76;
    world.run.arsenal.beam.status = 'firing';
    world.run.arsenal.beam.timer = 1;
    world.run.arsenal.beam.dual = rank >= 8;
    world.run.arsenal.beam.powerDown = 0;
    world.powers.shield.status = 'active';
    world.powers.shield.remaining = 5;
    world.powers.ionPulse.status = 'active';
    world.powers.ionPulse.remaining = 2;
    const center = { x: world.config.rules.arena.width / 2, y: world.config.rules.arena.height / 2 };
    const nextId = (): number => world.nextId++;
    if (world.config.enemiesByIndex.length !== 16) throw new Error('Expected all 16 Futuristic enemy variants in the browser fixture');
    world.enemies = world.config.enemiesByIndex.map((def, index) => {
      const pos = { x: 140 + (index % 4) * 330, y: 80 + Math.floor(index / 4) * 130 };
      return {
        id: nextId(), def, pos, prev: { ...pos }, vel: { x: 0, y: 0 }, hp: 100, heading: 0,
        frozen: 0, spawning: 0, speedScale: 1, cooldownScale: 1, pointsScale: 1, summoned: false, returns: false,
        lastPulse: 0,
        brain: { timer: 0, heading: 0, toggle: false, slot: null, phase: 0, side: 1 as const },
        attack: { phase: 'idle' as const, timer: 0, cooldown: 1, hasToken: false, tokenWait: 0, aim: 0, chosen: 'burst' as const, travelled: 0, beamId: null },
        order: null,
        dead: false,
      };
    });
    world.player.pos = { x: center.x, y: center.y + 250 };
    world.player.prev = { ...world.player.pos };
    world.playerShots = [{ id: nextId(), pos: { x: center.x + 70, y: center.y - 100 }, vel: { x: 0, y: -520 }, life: 1, damage: 10, dead: false }];
    world.projectiles = [{ id: nextId(), kind: 'meteor', radius: 12, fromBoss: true, skin: null, pos: { x: center.x - 100, y: center.y - 80 }, prev: { x: center.x - 100, y: center.y - 80 }, vel: { x: 20, y: 80 }, life: 4, age: 1, turnRate: 0, splitAfter: 0, splitCount: 0, splitSpeed: 0, dead: false }];
    // Both flight frames and one hit per enemy colour, clear of the other effects.
    for (const [index, colour] of ['teal', 'silver', 'blue', 'pink'].entries()) {
      for (const flight of [0, 1]) {
        spawnProjectile(world, { kind: 'burst', pos: { x: 40 + index * 40, y: center.y + 60 + flight * 70 }, angle: Math.PI / 2, speed: 80, fromBoss: false, skin: `enemy-shooter-${colour}` });
        const shot = world.projectiles.at(-1);
        if (shot !== undefined) shot.age = flight * 0.13;
      }
    }
    world.beams = [{ id: nextId(), kind: 'enemy', owner: 0, ownerIsBoss: false, skin: 'enemy-beam-shooter-teal', origin: { x: center.x - 180, y: center.y - 160 }, prevOrigin: { x: center.x - 180, y: center.y - 160 }, angle: Math.PI / 2, prevAngle: Math.PI / 2, baseAngle: Math.PI / 2, length: 300, width: 18, hitWidth: 18, telegraph: 0, active: 2, age: 1, prevAge: 1, trackRate: 0, sweep: 0, spin: 0, dead: false }];
    world.hazards = [{ id: nextId(), kind: 'blackHole', owner: 0, shape: { type: 'circle', x: center.x + 170, y: center.y + 70, r: 42 }, prevShape: { type: 'circle', x: center.x + 170, y: center.y + 70, r: 42 }, telegraph: 0, active: 2, age: 1, prevAge: 1, speed: 0, pull: 0, track: 0, dead: false }];
    world.collectables = (['goldStar', 'redRocket', 'shieldUpgrade', 'structuralElement', 'saveToken'] as const).map((kind, index) => ({
      id: nextId(), kind, pos: { x: center.x - 180 + index * 80, y: center.y + 130 }, life: 10, age: 1 + index * 0.1, fadeIn: 0, dead: false,
    }));
    world.purpleWaves = [{ origin: { x: center.x, y: center.y }, radius: 90, maxRadius: 180 }];
    world.spawners.radar = [{ pos: { x: center.x + 230, y: center.y - 170 }, timer: 2 }];
    // Also drops queued wreck explosions, which would surface in a later scene.
    effects.clear();
    effects.blast({ x: center.x - 90, y: center.y - 90 }, 'fire', 120, 0.5);
    effects.blast({ x: center.x + 300, y: center.y - 60 }, 'plasma', 120, 0.5);
    effects.update(0.1);
    for (const [index, colour] of ['teal', 'silver', 'blue', 'pink'].entries()) {
      world.events.emit('projectile:hit', { kind: 'burst', skin: `enemy-shooter-${colour}`, radius: 8, pos: { x: 40 + index * 60, y: center.y + 210 }, heading: Math.PI / 2 });
    }
    effects.update(0.1);
    effects.ring({ x: center.x + 80, y: center.y - 20 }, '#7fd4ff', 12, 110, 0.8, 5);
    effects.popup({ x: center.x + 100, y: center.y + 100 }, '+250');
    effects.hitTint = 0.35;
    renderer.render(world, 1, 0);
    hud.update(world);
  };
  Object.defineProperty(window, '__STAR_EATER_TEST__', {
    configurable: false,
    enumerable: false,
    value: {
      world: () => session.world,
      activeStyle: () => sprites.style,
      shipLayers: () => session.world === null ? [] : shipLayers(session.world, flownLook(), sprites.style),
      spriteAvailable: (name: string, color: string, size: number) => sprites.get(name, color, size) !== null,
      enemySpriteStatus: () => session.world?.config.enemiesByIndex.map((def) => ({ id: def.id, loaded: sprites.get(def.sprite, def.color, def.size) !== null })) ?? [],
      applyFixture,
      showNoticeFixture: () => {
        const world = session.world;
        if (world === null) throw new Error('A browser notice fixture requires an active run');
        world.events.emit('powerup:unlocked', { id: 'radar' });
      },
      applyBossFlashCutsceneFixture: () => {
        const world = session.world;
        if (world?.bosses.some((boss) => !boss.dead) !== true) {
          throw new Error('A browser boss-flash fixture requires an active boss');
        }
        // The flash is the end of a wreck, so production shows it only during the defeat scene.
        world.flow.phase = 'bossDefeat';
        world.flow.timer = Number.POSITIVE_INFINITY;
        effects.flash = 1;
        cutscene.sync(world, true);
        renderer.render(world, 1, 0);
      },
      applyWreckFixture: () => {
        const world = session.world;
        const boss = world?.bosses.find((entry) => !entry.dead);
        if (world === null || boss === undefined) throw new Error('A browser wreck fixture requires an active boss');
        effects.bossDeath(boss.def.id, boss.pos, boss.def.size);
        renderer.render(world, 1, 0);
      },
      pause: () => { session.pause(); },
      resume: () => { session.resume(); },
      render: () => {
        if (session.world !== null) {
          hud.update(session.world);
          missionPanel.update(session.world);
        }
        renderer.render(session.world, 1, 0);
      },
    },
  });
}
