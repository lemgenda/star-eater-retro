/**
 * The StarBlaster's guns (owner decision, Stage 7): below the inner-wing
 * rank of the damage track the ship fires from the nose; from it, from
 * the two inner-wing guns instead; from the full rank, from all three.
 * The campaign always fires from the nose (D-13). Each gun fires its own
 * bullet, so more guns deal more damage per trigger pull and use more
 * bullets.
 */
import { masteryRank } from '../mastery/mastery-curve.ts';
import type { World } from '../world/types.ts';

export const BLASTER_GUN_IDS = ['noseBlaster', 'innerWingLeft', 'innerWingRight'] as const;
type BlasterGunId = (typeof BLASTER_GUN_IDS)[number];

export interface BlasterGun {
  readonly id: BlasterGunId;
  /** Forward of the ship's centre, in ship sizes. */
  readonly forward: number;
  /** To the ship's right, in ship sizes (negative is left). */
  readonly side: number;
}

/** The blaster damage rank, 0 to 10; 0 in the campaign. */
export function blasterRank(world: World): number {
  if (world.run.mode !== 'endless') return 0;
  const guns = world.config.arsenal.starBlaster.guns;
  return masteryRank(world.config.arsenal.starBlaster.stats[guns.track], world.run.mastery.counters.blasterShots);
}

/** The guns that fire on a trigger pull, nose first. */
export function blasterGuns(world: World): BlasterGun[] {
  const { wingRank, fullRank, nose, wing } = world.config.arsenal.starBlaster.guns;
  const rank = blasterRank(world);
  const noseGun: BlasterGun = { id: 'noseBlaster', forward: nose.forward, side: 0 };
  const wings: BlasterGun[] = [
    { id: 'innerWingLeft', forward: wing.forward, side: -wing.side },
    { id: 'innerWingRight', forward: wing.forward, side: wing.side },
  ];
  if (rank >= fullRank) return [noseGun, ...wings];
  return rank >= wingRank ? wings : [noseGun];
}
