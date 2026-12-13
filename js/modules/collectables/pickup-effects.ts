/**
 * Pickup effect registry (spec 7.3). Each collectable kind maps to one
 * effect: what it does to the world, the score it pays and whether it feeds
 * the star combo. Adding a kind means adding an entry here; `collect` never
 * changes.
 */
import { TOKEN_MAX, type TokenKind } from '../../../shared/progress-contract.ts';
import type { CollectableKind } from '../config/schemas.ts';
import { damageBoss } from '../combat/damage.ts';
import { rechargeShield, repairHull } from '../combat/health-pool.ts';
import { endlessComponent, raiseComponent } from '../endless/components.ts';
import { cancelAttack } from '../enemies/attacks.ts';
import { addEnergy, growEnergy } from '../weapons/energy-cell.ts';
import { addBullets, equipBlaster, growMagazine } from '../weapons/magazine.ts';
import { startPurpleWave } from './purple-wave.ts';
import type { CollectableState, HealthPool, World } from '../world/types.ts';

export interface PickupEffect {
  /** Apply the effect; returns the base score it pays. */
  apply(world: World, item: CollectableState): number;
  /** Whether the pickup counts toward the star combo. */
  readonly combo: boolean;
}

function applyFreeze(world: World): void {
  const f = world.config.rules.powerups.freeze;
  world.freeze = f.duration;
  world.bossSlow = f.duration;
  for (const enemy of world.enemies) {
    if (!enemy.dead) cancelAttack(world, enemy);
  }
  world.events.enqueue('freeze:started', { duration: f.duration });
}

const scoring = (world: World) => world.config.rules.scoring;

/** Ship pickups only act in Endless Mode, where the shield and hull exist. */
function withHealth(world: World, change: (pool: HealthPool) => void): void {
  if (world.player.health !== null) change(world.player.health);
}

/** Count a token in the run and tell the session, which reports it to the account. */
function collectToken(world: World, kind: TokenKind): number {
  const tokens = world.run.tokens;
  if (tokens !== null) tokens[kind] = Math.min(TOKEN_MAX, tokens[kind] + 1);
  world.events.enqueue('token:collected', { kind });
  return 0;
}

/**
 * A component pickup (spec 20.3): in Endless it raises the component its
 * kind belongs to; elsewhere it does `campaign`, if anything.
 */
function componentPickup(campaign: (world: World) => void = () => undefined): PickupEffect {
  return {
    combo: false,
    apply: (world, item) => {
      const id = endlessComponent(world, item.kind);
      if (id === undefined) campaign(world);
      else raiseComponent(world, id);
      return 0;
    },
  };
}

export const PICKUP_EFFECTS: Readonly<Record<CollectableKind, PickupEffect>> = {
  goldStar: {
    combo: true,
    apply: (world) => {
      world.run.progress += 1;
      return scoring(world).goldStar;
    },
  },
  greenStar: {
    combo: true,
    apply: (world) => {
      applyFreeze(world);
      return scoring(world).greenStar;
    },
  },
  blueStar: {
    combo: true,
    apply: (world) => {
      world.player.starPower = world.config.rules.powerups.starPower.duration;
      world.events.enqueue('powerup:changed', { id: 'starPower', status: 'active' });
      return scoring(world).blueStar;
    },
  },
  purpleStar: {
    combo: true,
    apply: (world, item) => {
      startPurpleWave(world, item.pos);
      return 0;
    },
  },
  redRocket: {
    combo: false,
    apply: (world) => {
      const p = world.player;
      if (p.lives < world.config.rules.player.maxLives) {
        p.lives += 1;
        world.events.enqueue('player:lifeGained', { lives: p.lives });
      }
      return 0;
    },
  },
  azureBomb: {
    combo: true,
    apply: (world) => {
      const boss = world.bosses.find((b) => !b.dead);
      if (boss !== undefined) damageBoss(world, boss, 'bomb');
      return scoring(world).azureBomb;
    },
  },
  starBlaster: {
    combo: false,
    apply: (world) => {
      equipBlaster(world);
      return 0;
    },
  },
  bullet: {
    combo: false,
    apply: (world) => {
      addBullets(world, world.config.rules.collectables.kinds.bullet.amount);
      return 0;
    },
  },
  ammoStorage: componentPickup(growMagazine),
  bulletPack: {
    combo: false,
    apply: (world) => {
      addBullets(world, world.config.rules.collectables.kinds.bulletPack.amount);
      return 0;
    },
  },
  batteryPack: {
    combo: false,
    apply: (world) => {
      addEnergy(world, world.config.rules.collectables.kinds.batteryPack.amount);
      return 0;
    },
  },
  batteryBank: componentPickup(growEnergy),
  weldingSet: {
    combo: false,
    apply: (world) => {
      withHealth(world, (pool) => {
        repairHull(pool, world.config.endless.hull.weldShare * pool.hullMax);
      });
      return 0;
    },
  },
  /** Retired from the spawn tables (spec 20.3); kept so older saves still read. It counts as Structural Elements. */
  hullPlate: {
    combo: false,
    apply: (world) => {
      if (world.run.mode === 'endless') raiseComponent(world, 'structuralIntegrity');
      return 0;
    },
  },
  /**
   * Retired from the spawn tables (spec 20.3); kept so older saves still
   * read. The shield's size now comes from the Capacitor, so it acts as Star
   * Energy.
   */
  shieldUpgrade: {
    combo: false,
    apply: (world) => {
      withHealth(world, (pool) => {
        rechargeShield(pool, world.config.endless.starEnergyShare * pool.shieldMax);
      });
      return 0;
    },
  },
  saveToken: { combo: false, apply: (world) => collectToken(world, 'save') },
  loadToken: { combo: false, apply: (world) => collectToken(world, 'load') },
  structuralElements: componentPickup(),
  armourPlate: componentPickup(),
  shieldGeneratorPart: componentPickup(),
  engineParts: componentPickup(),
  alienLaser: componentPickup(),
  starEnergy: {
    combo: false,
    apply: (world) => {
      withHealth(world, (pool) => {
        rechargeShield(pool, world.config.endless.starEnergyShare * pool.shieldMax);
      });
      return 0;
    },
  },
};
