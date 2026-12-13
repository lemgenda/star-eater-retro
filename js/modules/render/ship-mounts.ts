/**
 * Mount tables for the modular ship (spec 20.7, prompt pack Section 11):
 * the draw order of the layers and, per presentation style, the anchor
 * points of the weapon mounts in ship space. Ship space has the nose
 * along +x and is measured in ship sizes, so (0.5, 0) is the tip of the
 * nose and (-0.5, 0) the tail; every layer shares the one transform from
 * the simulation's position and facing.
 *
 * The owner approved the mounts on the layer sheet
 * (docs/architecture/modular-ship.md). The simulation fires from the
 * points in data/arsenal.json, so the table matches them; every style
 * uses the same table until its art (Stages 9 to 11) needs its own.
 */
import { VISUAL_STYLE_IDS, type VisualStyle } from '../../../shared/visual-styles.ts';
import { BLASTER_GUN_IDS } from '../weapons/blaster-guns.ts';

/** Back to front (prompt pack Section 11). */
export const SHIP_LAYER_IDS = ['engineGlow', 'engine', 'beamWeapon', 'hull', 'projectileWeapon', 'decal', 'shield'] as const;
export type ShipLayerId = (typeof SHIP_LAYER_IDS)[number];

/** Weapon mounts: the base ones and those a mastery milestone adds. */
export const MOUNT_IDS = [
  ...BLASTER_GUN_IDS,
  'beamEmitter',
  'wingTipLeft',
  'wingTipRight',
  'engineNozzle',
] as const;
export type MountId = (typeof MOUNT_IDS)[number];

interface Mount {
  /** Forward of the centre, in ship sizes. */
  readonly x: number;
  /** To the ship's right (positive y on screen at facing 0), in ship sizes. */
  readonly y: number;
}

export type MountTable = Readonly<Record<MountId, Mount>>;

const PLACEHOLDER: MountTable = {
  noseBlaster: { x: 0.46, y: 0 },
  innerWingLeft: { x: 0.08, y: -0.2 },
  innerWingRight: { x: 0.08, y: 0.2 },
  beamEmitter: { x: 0.5, y: 0 },
  wingTipLeft: { x: -0.34, y: -0.4 },
  wingTipRight: { x: -0.34, y: 0.4 },
  engineNozzle: { x: -0.56, y: 0 },
};

export const MOUNT_TABLES: Readonly<Record<VisualStyle, MountTable>> = Object.fromEntries(
  VISUAL_STYLE_IDS.map((style) => [style, PLACEHOLDER]),
) as Record<VisualStyle, MountTable>;
