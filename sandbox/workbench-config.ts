/**
 * What the sandbox saves, exports and imports. One reader for all of it: the
 * session kept in the browser, a workbench file of any age, and the two files
 * of the game (`ship-appearance.json`, `ship-flight.json`). It answers with the
 * parts the file holds; a missing or unusable field takes the value of the
 * game, unknown fields are ignored, and a file that is broken in a way that
 * would lose something is refused as a whole.
 */
import * as z from 'zod';
import { parseShipAppearanceConfig, partLayoutOf, partLayoutSchema, shipAppearanceConfig, shipMountSchema } from '../shared/ship-appearance.ts';
import { CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS, canonicalFuturisticShipDesign, MODERN_SHIP_DESIGN_IDS, type CanonicalFuturisticShipDesign, type ModernShipDesign } from '../shared/ship-designs.ts';
import { DEFAULT_PART_LAYOUT, isDefaultLayout, PART_LAYOUT_KEYS, type PartLayout, type PartLayoutKey } from '../shared/ship-part-layout.ts';
import { parseShipFlightSettings, shipFlightSettings } from '../shared/ship-flight-settings.ts';
import { VISUAL_STYLE_IDS, type VisualStyleId } from '../shared/visual-styles.ts';
import { PLAYER_WEAPONS, WEAPON_EFFECTS } from '../shared/weapon-loadout.ts';

export const WORKBENCH_VERSION = 1;

/** The mapper settings of the Futuristic designs, and of the drawn ships. */
export const MAPPER_BUCKETS = [...CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS, '8bit'] as const;
export type MapperBucket = (typeof MAPPER_BUCKETS)[number];

export interface MapperSettings {
  orientation: 'down' | 'up';
  shieldOrientation: 'down' | 'up';
  shieldSource: 'sprite' | 'css';
  shieldY: number;
  /** Percent. */
  shieldScale: number;
  keyThresh: number;
  showCrosshair: boolean;
}

/** The picture of a design: its path under the ship folder of the game, or one the user gave. */
export interface SheetChoice {
  name: string;
  /** Given by the user in the sandbox, so the ship folder may not have it. */
  own: boolean;
}

export type MountTable = z.infer<typeof shipMountSchema>;
type StyleOption = '3d' | '2d' | '8bit';

export const STYLE_OPTIONS = { retro: '8bit', modern: '2d', futuristic: '3d' } as const satisfies Record<VisualStyleId, StyleOption>;

/** The parts a file holds; what it does not hold stays as it is in the sandbox. */
export interface WorkbenchParts {
  readonly kind: 'workbench' | 'appearance' | 'flight';
  readonly visualStyle?: StyleOption | undefined;
  readonly chassisPreset?: CanonicalFuturisticShipDesign | undefined;
  readonly modernDesign?: ModernShipDesign | undefined;
  readonly mountStyle?: VisualStyleId | undefined;
  readonly hullColor?: string | undefined;
  readonly decalColor?: string | undefined;
  readonly decalNone?: boolean | undefined;
  readonly weapons?: { readonly weaponColours: Record<string, string | null>; readonly weaponEffects: Record<string, string> } | undefined;
  readonly flight?: typeof shipFlightSettings.flight | undefined;
  readonly mountTables?: Record<VisualStyleId, MountTable> | undefined;
  /** Where the parts of each ship are drawn. */
  readonly partLayouts?: Partial<Record<PartLayoutKey, PartLayout>> | undefined;
  readonly upgrades?: Record<string, number> | undefined;
  readonly settings?: Partial<Record<MapperBucket, Partial<MapperSettings>>> | undefined;
  readonly assignments?: Record<CanonicalFuturisticShipDesign, SheetChoice> | undefined;
}

/** The picture the game uses for a design. */
export const gameSheet = (design: CanonicalFuturisticShipDesign): SheetChoice => ({ name: shipAppearanceConfig.futuristic.sheets[design], own: false });

type AppearanceConfig = typeof shipAppearanceConfig;

/** A share of 1 in percent, without the rounding noise of the product (1.08 is 108, not 108.00000000000001). */
const percent = (share: number): number => Math.round(share * 1e8) / 1e6;
const shareOf = (value: number): number => Math.round(value * 1e6) / 1e8;

function settingsOf(design: CanonicalFuturisticShipDesign, { orientations, keyThresholds, shields }: AppearanceConfig['futuristic']): Omit<MapperSettings, 'showCrosshair'> {
  const shield = shields[design];
  return {
    orientation: orientations[design],
    shieldOrientation: shield.orientation,
    shieldSource: shield.source,
    shieldY: shield.yOffset,
    shieldScale: percent(shield.scale),
    keyThresh: keyThresholds[design],
  };
}

/** The mapper settings the game has for a design. */
export function gameSettings(bucket: MapperBucket): MapperSettings {
  if (bucket === '8bit') return { orientation: 'down', shieldOrientation: 'down', shieldSource: 'sprite', shieldY: 0, shieldScale: 145, keyThresh: 24, showCrosshair: false };
  return { ...settingsOf(bucket, shipAppearanceConfig.futuristic), showCrosshair: false };
}

/** The ten sliders of the mount section, as they show one table. */
export type MountSliders = Record<'mountNoseX' | 'mountNoseY' | 'mountWingX' | 'mountWingY' | 'mountThirdX' | 'mountEmitterX' | 'mountTipX' | 'mountTipY' | 'mountEngineX' | 'mountEngineY', number>;

export const mirroredMount = (x: number, y: number): { x: number; y: number }[] => (Math.abs(y) < 1e-9 ? [{ x, y: 0 }] : [{ x, y: -y }, { x, y }]);

export function mountSliders({ modules, engine }: MountTable): MountSliders {
  const first = (id: keyof MountTable['modules']): { x: number; y: number } => {
    const point = modules[id][0];
    if (point === undefined) throw new Error(`The mount table has no point for ${id}.`);
    return point;
  };
  return {
    mountNoseX: first('noseBlasters').x,
    mountNoseY: Math.abs(first('noseBlasters').y),
    mountWingX: first('innerWingBlasters').x,
    mountWingY: Math.abs(first('innerWingBlasters').y),
    mountThirdX: first('thirdNoseBlaster').x,
    mountEmitterX: first('noseEmitter').x,
    mountTipX: first('wingTipLasers').x,
    mountTipY: Math.abs(first('wingTipLasers').y),
    mountEngineX: engine.x,
    mountEngineY: engine.y,
  };
}

const mountTable = (s: MountSliders): MountTable => ({
  modules: {
    noseBlasters: mirroredMount(s.mountNoseX, s.mountNoseY),
    innerWingBlasters: mirroredMount(s.mountWingX, s.mountWingY),
    thirdNoseBlaster: [{ x: s.mountThirdX, y: 0 }],
    noseEmitter: [{ x: s.mountEmitterX, y: 0 }],
    wingTipLasers: mirroredMount(s.mountTipX, s.mountTipY),
  },
  engine: { x: s.mountEngineX, y: s.mountEngineY },
});

const within = (min: number, max: number, fallback: number) =>
  z.number().catch(fallback).transform((value) => Math.min(max, Math.max(min, value)));
const colour = z.string().regex(/^#[0-9a-f]{6}$/i);
const optional = <T extends z.ZodType>(schema: T) => schema.optional().catch(undefined);
const direction = z.enum(['down', 'up']);
const perStyle = <T extends z.ZodType>(schema: T) => z.object({ retro: schema, modern: schema, futuristic: schema });

const settingsSchema = (game: MapperSettings) => z.object({
  orientation: direction.catch(game.orientation),
  shieldOrientation: direction.catch(game.shieldOrientation),
  shieldSource: z.enum(['sprite', 'css']).catch(game.shieldSource),
  shieldY: within(-60, 60, game.shieldY),
  shieldScale: within(80, 200, game.shieldScale),
  keyThresh: within(0, 80, game.keyThresh).transform(Math.round),
  showCrosshair: z.boolean().catch(game.showCrosshair),
});

const slidersSchema = (game: MountSliders) => {
  const slider = (key: keyof MountSliders) => within(-0.5, 0.5, game[key]);
  return z.object({
    mountNoseX: slider('mountNoseX'), mountNoseY: slider('mountNoseY'),
    mountWingX: slider('mountWingX'), mountWingY: slider('mountWingY'),
    mountThirdX: slider('mountThirdX'), mountEmitterX: slider('mountEmitterX'),
    mountTipX: slider('mountTipX'), mountTipY: slider('mountTipY'),
    mountEngineX: slider('mountEngineX'), mountEngineY: slider('mountEngineY'),
  });
};

const workbenchSchema = z.object({
  version: z.literal(WORKBENCH_VERSION),
  visualStyle: optional(z.enum(['3d', '2d', '8bit'])),
  chassisPreset: optional(z.string()),
  modernDesign: optional(z.enum(MODERN_SHIP_DESIGN_IDS)),
  mountStyle: optional(z.enum(VISUAL_STYLE_IDS)),
  appearance: z.object({
    hullColor: optional(colour),
    decalColor: optional(colour),
    decalNone: optional(z.boolean()),
    shieldSource: optional(z.enum(['sprite', 'css'])),
    weaponColours: z.record(z.string(), z.unknown()).catch({}),
    weaponEffects: z.record(z.string(), z.unknown()).catch({}),
  }).optional(),
  flight: z.record(z.string(), z.unknown()).optional(),
  // Broken geometry would move the guns: it refuses the file.
  mountTables: perStyle(shipMountSchema).optional(),
  // Files from before the tables have only the sliders, per style or once for all.
  mounts: z.record(z.string(), z.unknown()).optional(),
  partLayouts: z.record(z.string(), z.unknown()).optional(),
  upgrades: z.record(z.string(), within(1, 10, 10).transform(Math.round)).optional(),
  settings: z.record(z.string(), z.unknown()),
  assignments: z.record(z.string(), z.object({ top: z.string().nullish(), own: z.boolean().optional() }).catch({})),
});
type WorkbenchFile = z.infer<typeof workbenchSchema>;

const eachDesign = <T>(value: (design: CanonicalFuturisticShipDesign) => T): Record<CanonicalFuturisticShipDesign, T> => ({
  comet: value('comet'), hunter: value('hunter'), shadow: value('shadow'), striker: value('striker'), thunder: value('thunder'), santa: value('santa'),
  starfighter: value('starfighter'), battlestar: value('battlestar'), scout: value('scout'), interceptor: value('interceptor'),
});

function weaponsOf({ weaponColours, weaponEffects }: NonNullable<WorkbenchFile['appearance']>): NonNullable<WorkbenchParts['weapons']> {
  return {
    weaponColours: Object.fromEntries(PLAYER_WEAPONS.map((weapon) => [weapon, colour.nullable().catch(null).parse(weaponColours[weapon])])),
    weaponEffects: Object.fromEntries(PLAYER_WEAPONS.map((weapon) => [weapon, z.enum(WEAPON_EFFECTS[weapon] as readonly string[]).catch(WEAPON_EFFECTS[weapon][0]).parse(weaponEffects[weapon])])),
  };
}

function tablesOf({ mountTables, mounts }: WorkbenchFile): WorkbenchParts['mountTables'] {
  if (mountTables !== undefined || mounts === undefined) return mountTables;
  const ofStyle = VISUAL_STYLE_IDS.every((style) => style in mounts);
  const table = (style: VisualStyleId): MountTable =>
    mountTable(slidersSchema(mountSliders(shipAppearanceConfig.mounts[style])).parse(ofStyle ? mounts[style] : mounts));
  return { retro: table('retro'), modern: table('modern'), futuristic: table('futuristic') };
}

/** The layouts a session holds; one that cannot be used takes the value of the game. */
const layoutsOf = (saved: Record<string, unknown>): Partial<Record<PartLayoutKey, PartLayout>> =>
  Object.fromEntries(PART_LAYOUT_KEYS.filter((key) => key in saved).map((key) => [key, partLayoutSchema.catch(structuredClone(partLayoutOf(key)) as z.infer<typeof partLayoutSchema>).parse(saved[key])]));

function fromWorkbench(file: WorkbenchFile): WorkbenchParts {
  const { appearance } = file;
  const chassisPreset = canonicalFuturisticShipDesign(file.chassisPreset ?? null) ?? undefined;
  const settings = Object.fromEntries(MAPPER_BUCKETS.flatMap((bucket) => {
    const incoming = file.settings[bucket];
    if (incoming === undefined) return [];
    // Old files name the shield source once, for the design they show.
    const game = gameSettings(bucket);
    const shieldSource = bucket === chassisPreset ? appearance?.shieldSource ?? game.shieldSource : game.shieldSource;
    return [[bucket, settingsSchema({ ...game, shieldSource }).parse(incoming)]];
  }));
  return {
    kind: 'workbench',
    visualStyle: file.visualStyle,
    chassisPreset,
    modernDesign: file.modernDesign,
    mountStyle: file.mountStyle,
    hullColor: appearance?.hullColor,
    decalColor: appearance?.decalColor,
    decalNone: appearance?.decalNone,
    weapons: appearance === undefined ? undefined : weaponsOf(appearance),
    flight: file.flight === undefined ? undefined : parseShipFlightSettings({ version: 1, flight: { ...shipFlightSettings.flight, ...file.flight } }).flight,
    mountTables: tablesOf(file),
    partLayouts: file.partLayouts === undefined ? undefined : layoutsOf(file.partLayouts),
    upgrades: file.upgrades,
    settings,
    assignments: eachDesign((design) => {
      const { top, own } = file.assignments[design] ?? {};
      // The pictures of the game have a folder in their name; older files name one of the user without it.
      return typeof top === 'string' ? { name: top, own: own ?? !top.includes('/') } : gameSheet(design);
    }),
  };
}

function fromAppearance({ defaults, futuristic, mounts, parts }: AppearanceConfig): WorkbenchParts {
  return {
    kind: 'appearance',
    visualStyle: STYLE_OPTIONS[defaults.visualStyle],
    chassisPreset: canonicalFuturisticShipDesign(defaults.futuristicDesign) ?? undefined,
    mountStyle: defaults.visualStyle,
    hullColor: defaults.hullColor,
    decalColor: defaults.decalColor ?? undefined,
    decalNone: defaults.decalColor === null,
    mountTables: mounts,
    partLayouts: Object.fromEntries(PART_LAYOUT_KEYS.map((key) => [key, parts?.[key] ?? DEFAULT_PART_LAYOUT])),
    settings: eachDesign((design) => settingsOf(design, futuristic)),
    assignments: eachDesign((design) => ({ name: futuristic.sheets[design], own: false })),
  };
}

const has = (value: object, ...keys: readonly string[]): boolean => keys.every((key) => key in value);

/** Read a saved session or an imported file; throws an Error with a sentence for the user. */
export function parseWorkbenchFile(value: unknown): WorkbenchParts {
  if (typeof value !== 'object' || value === null) throw new Error('This is not a configuration file.');
  try {
    if (has(value, 'defaults', 'futuristic', 'mounts')) return fromAppearance(parseShipAppearanceConfig(value));
    if (has(value, 'settings', 'assignments')) return fromWorkbench(workbenchSchema.parse(value));
    if (has(value, 'flight')) return { kind: 'flight', flight: parseShipFlightSettings(value).flight };
  } catch (error) {
    if (!(error instanceof z.ZodError)) throw error;
    const [issue] = error.issues;
    throw new Error(`The file has a value that cannot be used: ${issue?.path.join('.') ?? ''} (${issue?.message ?? ''}).`, { cause: error });
  }
  throw new Error('Unsupported or invalid configuration file.');
}

const FOLDER: Partial<Record<CanonicalFuturisticShipDesign, string>> = { santa: 'xmas' };

/** The choice for a picture the user gives: the path it will have in the ship folder of the game. */
export const ownSheet = (design: CanonicalFuturisticShipDesign, file: string): SheetChoice => ({ name: `${FOLDER[design] ?? 'player'}/${file}`, own: true });

/** Whether `file` is the picture a design waits for. */
export const isSheetFile = (choice: SheetChoice, file: string): boolean => choice.name.split('/').at(-1)?.toLowerCase() === file.toLowerCase();

/** The settings in the format of `data/ship-appearance.json`; the old design ids follow the design they stand for. */
export function appearanceFile(
  defaults: AppearanceConfig['defaults'],
  settings: Record<CanonicalFuturisticShipDesign, MapperSettings>,
  sheets: Record<CanonicalFuturisticShipDesign, SheetChoice>,
  mounts: Record<VisualStyleId, MountTable>,
  layouts: Partial<Record<PartLayoutKey, PartLayout>> = {},
): AppearanceConfig {
  // Only the ships that were changed: the file of an untouched sandbox stays the file of the game.
  const parts = Object.fromEntries(Object.entries(layouts).filter(([, layout]) => !isDefaultLayout(layout)));
  const forEachId = <T>(value: (design: CanonicalFuturisticShipDesign) => T): Record<string, T> =>
    Object.fromEntries(Object.keys(shipAppearanceConfig.futuristic.sheets).map((id) => [id, value(canonicalFuturisticShipDesign(id) ?? 'hunter')]));
  for (const { name } of Object.values(sheets)) {
    if (!name.endsWith('_topdown.webp')) throw new Error(`The game needs a picture named like comet_topdown.webp. Rename ${name.split('/').at(-1) ?? name} and import it again.`);
  }
  return parseShipAppearanceConfig({
    version: 1,
    defaults,
    futuristic: {
      sheets: forEachId((design) => sheets[design].name),
      orientations: forEachId((design) => settings[design].orientation),
      keyThresholds: forEachId((design) => settings[design].keyThresh),
      shields: forEachId((design) => ({
        source: settings[design].shieldSource,
        orientation: settings[design].shieldOrientation,
        scale: shareOf(settings[design].shieldScale),
        yOffset: settings[design].shieldY,
      })),
    },
    mounts,
    ...(Object.keys(parts).length > 0 ? { parts } : {}),
  });
}
