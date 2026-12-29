/**
 * Cloud progress and autosave wire formats (docs/accounts-design.md,
 * Sections 6 and 7.5, phase E). Shared by the game and the Worker so the
 * two cannot drift.
 */
import * as z from 'zod';
import arsenalJson from '../data/arsenal.json' with { type: 'json' };
import endlessJson from '../data/endless.json' with { type: 'json' };
import gameJson from '../data/game.json' with { type: 'json' };
import { gameModeSchema } from './leaderboard-contract.ts';
import { rarityTiming } from './rarity.ts';

/** Mastery counters kept in the hangar profile; the single list for client and Worker. */
export const MASTERY_COUNTERS = [
  'blasterShots',
  'beamEnergy',
  'ionPulses',
  'starPowerSeconds',
  'shieldSeconds',
  'shieldRegenerated',
  'thrustSeconds',
] as const;
export type MasteryCounter = (typeof MASTERY_COUNTERS)[number];

/** Upper bound for one stored counter; far above any real play. */
const COUNTER_MAX = 1_000_000_000;
const BADGES_MAX = 64;
/** The largest magazine and energy cell (data/arsenal.json). */
const MAGAZINE_MAX = arsenalJson.starBlaster.magazine.maxCapacity;
const ENERGY_MAX = arsenalJson.noseBeam.energy.maxCapacity;

const shield = endlessJson.shield;
const hull = endlessJson.hull;

/**
 * Ship upgrades are the pools' absolute values (0 means the base value),
 * bounded by the pools' own maximums (data/endless.json).
 */
const shipUpgradesWireSchema = z.object({
  shieldMax: z.number().min(0).max(shield.max),
  shieldRegen: z.number().min(0).max(shield.maxRegen),
  hullMax: z.number().min(0).max(hull.max),
});

/** The ship components and their highest levels (data/endless.json). */
const COMPONENTS = Object.entries(endlessJson.components) as [keyof typeof endlessJson.components, { steps: number }][];
type Components = Record<keyof typeof endlessJson.components, number>;
const noLevels = (): Components => Object.fromEntries(COMPONENTS.map(([id]) => [id, 0])) as Components;
const componentsWireSchema = z.object(
  Object.fromEntries(COMPONENTS.map(([id, { steps }]) => [id, z.int().min(0).max(steps).default(0)])) as Record<keyof Components, z.ZodDefault<z.ZodInt>>,
);

const counterSchema = z.int().min(0).max(COUNTER_MAX);

export const hangarWireSchema = z.object({
  counters: z.object(
    Object.fromEntries(MASTERY_COUNTERS.map((c) => [c, counterSchema.default(0)])) as Record<MasteryCounter, z.ZodDefault<z.ZodInt>>,
  ),
  badges: z.array(z.string().min(1).max(32)).max(BADGES_MAX),
  magazineCapacity: z.int().min(0).max(MAGAZINE_MAX),
  energyCapacity: z.int().min(0).max(ENERGY_MAX),
  ship: shipUpgradesWireSchema,
  /** Added in v0.120.0: a game or a stored profile from before has none. */
  components: componentsWireSchema.default(noLevels),
  alienLaser: z.boolean().default(false),
});

export const metaWireSchema = z.object({
  endlessUnlocked: z.boolean(),
  bestLevel: z.int().min(0).max(10_000),
  bossesDefeated: z.int().min(0).max(5),
});

type HangarWire = z.infer<typeof hangarWireSchema>;

/** Body of a progress merge and the merged answer. */
export const progressSchema = z.object({ hangar: hangarWireSchema, meta: metaWireSchema });
export type Progress = z.infer<typeof progressSchema>;

const maxShip = (a: HangarWire['ship'], b: HangarWire['ship']): HangarWire['ship'] => ({
  shieldMax: Math.max(a.shieldMax, b.shieldMax),
  shieldRegen: Math.max(a.shieldRegen, b.shieldRegen),
  hullMax: Math.max(a.hullMax, b.hullMax),
});

/** The larger value per counter and capacity, badges united: a merge never lowers anything. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  return {
    hangar: {
      counters: Object.fromEntries(
        MASTERY_COUNTERS.map((c) => [c, Math.max(a.hangar.counters[c], b.hangar.counters[c])]),
      ) as Record<MasteryCounter, number>,
      badges: [...new Set([...a.hangar.badges, ...b.hangar.badges])].slice(0, BADGES_MAX),
      magazineCapacity: Math.max(a.hangar.magazineCapacity, b.hangar.magazineCapacity),
      energyCapacity: Math.max(a.hangar.energyCapacity, b.hangar.energyCapacity),
      ship: maxShip(a.hangar.ship, b.hangar.ship),
      components: Object.fromEntries(COMPONENTS.map(([id]) => [id, Math.max(a.hangar.components[id], b.hangar.components[id])])) as Components,
      alienLaser: a.hangar.alienLaser || b.hangar.alienLaser,
    },
    meta: {
      endlessUnlocked: a.meta.endlessUnlocked || b.meta.endlessUnlocked,
      bestLevel: Math.max(a.meta.bestLevel, b.meta.bestLevel),
      bossesDefeated: Math.max(a.meta.bossesDefeated, b.meta.bossesDefeated),
    },
  };
}

export const emptyProgress = (): Progress => ({
  hangar: {
    counters: Object.fromEntries(MASTERY_COUNTERS.map((c) => [c, 0])) as Record<MasteryCounter, number>,
    badges: [],
    magazineCapacity: 0,
    energyCapacity: 0,
    ship: { shieldMax: 0, shieldRegen: 0, hullMax: 0 },
    components: noLevels(),
    alienLaser: false,
  },
  meta: { endlessUnlocked: false, bestLevel: 0, bossesDefeated: 0 },
});

/** Autosave slots: one per mode, written after boss levels (phase E). */
const AUTOSAVE_SLOTS = ['auto-campaign', 'auto-endless'] as const;
export type AutosaveSlot = (typeof AUTOSAVE_SLOTS)[number];

/** Manual slots, written with a Save Token and loaded with a Load Token (phase F). */
export const MANUAL_SLOTS = ['manual-1', 'manual-2', 'manual-3', 'manual-4', 'manual-5'] as const;
export type ManualSlot = (typeof MANUAL_SLOTS)[number];

export const SAVE_SLOTS = [...AUTOSAVE_SLOTS, ...MANUAL_SLOTS] as const;
export type SaveSlot = (typeof SAVE_SLOTS)[number];
export const saveSlotSchema = z.enum(SAVE_SLOTS);
export const isManualSlot = (slot: SaveSlot): slot is ManualSlot => slot.startsWith('manual-');

/** Tokens a run can add to the account: Save and Load Tokens (design Section 6.2) and the Pilot Change Token. */
const TOKEN_KINDS = ['save', 'load', 'pilot'] as const;
export type TokenKind = (typeof TOKEN_KINDS)[number];
/** At most this many of each are kept. */
export const TOKEN_MAX: Readonly<Record<TokenKind, number>> = { save: 5, load: 5, pilot: 1 };

/** The spawn cooldown of a token's rarity in the data: no token can appear more often. */
const tokenCooldown = (rarity: number): number => rarityTiming(gameJson.collectables, rarity).cooldown;
/**
 * At most one token of each kind per this many seconds of play in a run:
 * its spawn cooldown, from its rarity in the data.
 */
export const TOKEN_GAIN_SECONDS: Readonly<Record<TokenKind, number>> = {
  save: tokenCooldown(endlessJson.collectables.saveToken.rarity),
  load: tokenCooldown(endlessJson.collectables.loadToken.rarity),
  pilot: tokenCooldown(gameJson.collectables.everyMode.pilotToken.rarity),
};

const held = (kind: TokenKind) => z.int().min(0).max(TOKEN_MAX[kind]);
export const tokenPurseSchema = z.object({
  save: held('save'),
  load: held('load'),
  /** Added in v0.94.0: a Worker that predates it keeps none, so none may drop. */
  pilot: held('pilot').default(TOKEN_MAX.pilot),
});
export type TokenPurse = z.infer<typeof tokenPurseSchema>;

/** A token picked up in a run; `playS` is the run's play time so far. */
export const tokenGainSchema = z.object({
  runId: z.uuid(),
  mode: gameModeSchema,
  kind: z.enum(TOKEN_KINDS),
  playS: z.int().min(0).max(30 * 24 * 3600),
});
export type TokenGain = z.infer<typeof tokenGainSchema>;
export const slotForMode = (mode: z.infer<typeof gameModeSchema>): AutosaveSlot => (mode === 'campaign' ? 'auto-campaign' : 'auto-endless');

/** Largest stored save (design Section 6.3), matching the table's CHECK. */
export const SAVE_DATA_MAX = 65_536;

/** What the Worker checks of a save: the same facts a finished run reports. */
const saveFactsSchema = z.object({
  mode: gameModeSchema,
  level: z.int().min(1).max(10_000),
  score: z.int().min(0).max(100_000_000),
  bosses: z.int().min(0).max(5),
  durationS: z.int().min(0).max(30 * 24 * 3600),
  continues: z.int().min(0).max(10_000),
});
export type SaveFacts = z.infer<typeof saveFactsSchema>;

export const saveWriteSchema = z.object({
  runId: z.uuid(),
  /** The revision this write replaces; 0 for an empty slot. */
  revision: z.int().min(0),
  format: z.int().min(1).max(1000),
  gameVer: z.string().min(1).max(32),
  facts: saveFactsSchema,
  data: z.string().min(2).max(SAVE_DATA_MAX),
});
export type SaveWrite = z.infer<typeof saveWriteSchema>;

const saveSummarySchema = z.object({
  slot: saveSlotSchema,
  /** The mode the saved run started in. */
  mode: gameModeSchema,
  revision: z.int().min(1),
  format: z.int(),
  gameVer: z.string(),
  level: z.int(),
  score: z.int(),
  savedAt: z.int(),
});
export type SaveSummary = z.infer<typeof saveSummarySchema>;

/** The slots this account may use, and its tokens (Save and Load Tokens are zero below Ace). */
export const saveListSchema = z.object({ saves: z.array(saveSummarySchema), tokens: tokenPurseSchema });
export type SaveList = z.infer<typeof saveListSchema>;
export const saveRevisionSchema = z.object({ revision: z.int().min(1) });

/** Continuing a save: a fresh run ticket and the stored snapshot. */
export const resumeSchema = z.object({
  ticket: z.object({
    runId: z.uuid(),
    seed: z.int().min(0).max(0xffffffff),
    mode: gameModeSchema,
    issuedAt: z.int().nonnegative(),
    expiresAt: z.int().nonnegative(),
  }),
  format: z.int(),
  data: z.string(),
});
export type Resume = z.infer<typeof resumeSchema>;
