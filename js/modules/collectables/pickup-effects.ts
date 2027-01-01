/**
 * Pickup effect registry (spec 7.3). Each collectable kind maps to one
 * effect: what it does to the world, the score it pays and whether it feeds
 * the star combo. Adding a kind means adding an entry here; `collect` never
 * changes.
 */
import { bombTarget } from '../bosses/boss-target.ts';
import { TOKEN_MAX, type TokenKind } from '../../../shared/progress-contract.ts';
import type { CollectableKind } from '../config/schemas.ts';
import { damageBoss } from '../combat/damage.ts';
import { canRepairHull, canUpgradeHull, canUpgradeShield, repairHull, upgradeHull, upgradeShield } from '../combat/health-pool.ts';
import { countCampaignMagazine, raiseComponent } from '../endless/components.ts';
import { supplyAmount } from '../endless/supplies.ts';
import type { ComponentId } from '../config/endless-schema.ts';
import { cancelAttack } from '../enemies/attacks.ts';
import { addEnergy, growEnergy, isEnergyFull } from '../weapons/energy-cell.ts';
import { addBullets, equipBlaster, growMagazine, isMagazineFull } from '../weapons/magazine.ts';
import { startPurpleWave } from './purple-wave.ts';
import type { WingmanRole } from '../config/wingmen-schema.ts';
import { callWingmen } from '../wingmen/call-wingmen.ts';
import type { CollectableState, HealthPool, World } from '../world/types.ts';

export interface PickupEffect {
  /** Apply the effect; returns the base score it pays. */
  apply(world: World, item: CollectableState): number;
  /** Whether the pickup counts toward the star combo. */
  readonly combo: boolean;
  /**
   * Whether the ship can use the item now; always, when left out. The score of the
   * player counts only useful items (docs/game-design-spec.md, section 13.3).
   */
  readonly useful?: (world: World) => boolean;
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

/** Whether the health of the ship leaves room for the pickup. */
const room = (test: (pool: HealthPool, world: World) => boolean) => (world: World): boolean =>
  world.player.health !== null && test(world.player.health, world);

const magazineHasRoom = (world: World): boolean => !isMagazineFull(world);

/** A ship component pickup: one level more (refused at the maximum before it gets here). */
function component(id: ComponentId): PickupEffect {
  return {
    combo: false,
    apply: (world) => {
      raiseComponent(world, id);
      return 0;
    },
  };
}

/**
 * Ammo Storage and BatteryBank are component pickups in Endless Mode and
 * the old fixed steps in the campaign.
 */
function capacity(id: 'ammoMagazine' | 'energyCell', campaign: (world: World) => void): PickupEffect {
  return {
    combo: false,
    apply: (world) => {
      if (world.run.mode === 'endless') raiseComponent(world, id);
      else campaign(world);
      return 0;
    },
  };
}

/** Calls wingmen; the spawn rules let one team fly at a time. */
function wingmen(role: WingmanRole): PickupEffect {
  return {
    combo: false,
    apply: (world) => {
      callWingmen(world, role);
      return 0;
    },
  };
}

/** Count a token in the run and tell the session, which reports it to the account. */
function collectToken(world: World, kind: TokenKind): number {
  const tokens = world.run.tokens;
  const held = tokens?.[kind];
  if (tokens !== null && held !== undefined) tokens[kind] = Math.min(TOKEN_MAX[kind], held + 1);
  world.events.enqueue('token:collected', { kind });
  return 0;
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
    useful: (world) => world.player.lives < world.config.rules.player.maxLives,
    apply: (world) => {
      const p = world.player;
      if (p.lives < world.config.rules.player.maxLives) {
        p.lives += 1;
        world.events.enqueue('player:lifeGained', { lives: p.lives });
      }
      return 0;
    },
  },
  santaLife: {
    combo: false,
    useful: (world) => world.player.lives < world.config.rules.player.maxLives,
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
    // Not judged: shooting a boss is as good as bombing it.
    useful: () => false,
    apply: (world) => {
      const boss = bombTarget(world);
      if (boss !== undefined) damageBoss(world, boss, 'bomb');
      return scoring(world).azureBomb;
    },
  },
  starBlaster: {
    combo: false,
    useful: (world) => !world.run.arsenal.blaster || magazineHasRoom(world),
    apply: (world) => {
      equipBlaster(world);
      return 0;
    },
  },
  bullet: {
    combo: false,
    useful: magazineHasRoom,
    apply: (world) => {
      addBullets(world, world.config.rules.collectables.kinds.bullet.amount);
      return 0;
    },
  },
  ammoStorage: capacity('ammoMagazine', (world) => {
    growMagazine(world);
    countCampaignMagazine(world);
  }),
  bulletPack: {
    combo: false,
    useful: magazineHasRoom,
    apply: (world) => {
      const { amount } = world.config.rules.collectables.kinds.bulletPack;
      addBullets(world, supplyAmount(world, 'bulletPack', amount, world.run.arsenal.capacity));
      return 0;
    },
  },
  batteryPack: {
    combo: false,
    useful: (world) => !isEnergyFull(world),
    apply: (world) => {
      const { amount } = world.config.rules.collectables.kinds.batteryPack;
      addEnergy(world, supplyAmount(world, 'batteryPack', amount, world.run.arsenal.energyCapacity));
      return 0;
    },
  },
  batteryBank: capacity('energyCell', growEnergy),
  weldingSet: {
    combo: false,
    useful: room(canRepairHull),
    apply: (world) => {
      withHealth(world, (pool) => {
        repairHull(pool, supplyAmount(world, 'weldingSet', world.config.endless.hull.weldRepair, pool.hullMax));
      });
      return 0;
    },
  },
  hullPlate: {
    combo: false,
    useful: room((pool, world) => canUpgradeHull(pool, world.config.endless)),
    apply: (world) => {
      withHealth(world, (pool) => {
        upgradeHull(pool, world.config.endless);
      });
      return 0;
    },
  },
  shieldUpgrade: {
    combo: false,
    useful: room((pool, world) => canUpgradeShield(pool, world.config.endless)),
    apply: (world) => {
      withHealth(world, (pool) => {
        upgradeShield(pool, world.config.endless);
      });
      return 0;
    },
  },
  saveToken: { combo: false, apply: (world) => collectToken(world, 'save') },
  loadToken: { combo: false, apply: (world) => collectToken(world, 'load') },
  pilotToken: { combo: false, apply: (world) => collectToken(world, 'pilot') },
  structuralElement: component('structuralIntegrity'),
  armourPlate: component('armourPlating'),
  shieldGenerator: component('shieldGenerators'),
  engineParts: component('maneuveringThrusters'),
  starEnergy: {
    combo: false,
    useful: room((pool) => pool.shield < pool.shieldMax),
    apply: (world) => {
      withHealth(world, (pool) => {
        pool.shield = Math.min(pool.shieldMax, pool.shield + world.config.endless.shield.starEnergyRestore);
      });
      return 0;
    },
  },
  /** The Alien Laser: the Nose Beam can fire from now on, once a run (spec 20.5). */
  alienLaser: {
    combo: false,
    useful: (world) => !world.run.arsenal.alienLaser,
    apply: (world) => {
      const a = world.run.arsenal;
      if (a.alienLaser) return 0;
      a.alienLaser = true;
      world.events.enqueue('weapon:unlocked', { weapon: 'noseBeam' });
      return 0;
    },
  },
  berserkerSupport: wingmen('berserker'),
  sentinelSupport: wingmen('sentinel'),
  pirateSupport: wingmen('pirate'),
  /** The score of Santa Adventure: one point each. */
  present: { combo: false, apply: () => 1 },
  /** One a run: the account holds a single nickname token. */
  nickToken: {
    combo: false,
    apply: (world) => {
      const santa = world.run.santa;
      if (santa !== null) world.run.santa = { ...santa, nickTokenRarity: null };
      world.events.enqueue('nickToken:collected', {});
      return 0;
    },
  },
};
