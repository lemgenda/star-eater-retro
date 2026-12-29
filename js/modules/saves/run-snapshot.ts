/**
 * Run snapshots for autosaves (docs/accounts-design.md, Section 6.3).
 * A snapshot is taken at the start of a level, when no enemy, shot or
 * pickup is on the field, so it holds only what carries between levels:
 * score, rewards, arsenal, ship pools, perks, mastery and spawn clocks.
 * Restoring builds a fresh world with a new seed (a continued run is a new
 * run) and puts that state back.
 */
import * as z from 'zod';
import { planFirstLevel } from '../endless/adaptive-level.ts';
import { MASTERY_COUNTERS, type MasteryCounter, type TokenPurse } from '../../../shared/progress-contract.ts';
import { COMPONENT_IDS, FIELD_MISSION_IDS, PERK_IDS } from '../config/endless-schema.ts';
import { componentsFromHangar, componentsFromValues, fitComponents, noComponents, type ComponentLevels } from '../endless/components.ts';
import { errorContext, logger } from '../core/logger.ts';
import { missionChoice, type MissionChoice } from '../endless/missions.ts';
import { shipUpgradesOf } from '../combat/health-pool.ts';
import type { GameConfig } from '../config/game-config.ts';
import { bossAttackIdSchema, collectableKindSchema, enemyTypeIdSchema, rewardIdSchema } from '../config/schemas.ts';
import { startLevel } from '../progression/level-flow.ts';
import { planLevel } from '../progression/level-planner.ts';
import type { SantaEntry } from '../santa/santa-season.ts';
import { enterSanta } from '../santa/santa-ship.ts';
import type { GameMode, HangarSnapshot, SimulationOptions, World } from '../world/types.ts';
import { createWorld, newPower, newSpawnTable } from '../world/world.ts';

/**
 * Bump when the snapshot shape changes; older formats need a migration step.
 * Format 2 adds the ship component levels (spec 20.3); a format 1 snapshot
 * has none, and `restoreRun` derives them from its capacities.
 */
export const SNAPSHOT_FORMAT = 2;
/** The oldest format this build still reads. */
const OLDEST_SNAPSHOT_FORMAT = 1;

/** The snapshot formats this build can restore: format 1 up to the current one. */
export const snapshotFormatSchema = z.int().min(OLDEST_SNAPSHOT_FORMAT).max(SNAPSHOT_FORMAT);

const count = z.number().min(0);
const modeSchema = z.enum(['campaign', 'endless']);

const missionChoiceSchema: z.ZodType<MissionChoice> = z.object({ id: z.enum(FIELD_MISSION_IDS), target: enemyTypeIdSchema.nullable() });

export const runSnapshotSchema = z.object({
  mode: modeSchema,
  startMode: modeSchema,
  assist: z.boolean(),
  level: z.int().min(1),
  maxLevel: z.int().min(1),
  score: z.int().min(0),
  bestScore: z.int().min(0),
  bossesDefeated: z.int().min(0).max(5),
  /** The skills of the mini bosses met so far, by level. Absent before v0.123.0. */
  miniSkills: z.record(z.string().regex(/^\d{1,2}$/), z.array(bossAttackIdSchema)).optional(),
  continues: z.int().min(0),
  playTime: count,
  unlocks: z.array(rewardIdSchema),
  perks: z.partialRecord(z.enum(PERK_IDS), z.int().min(0)),
  /** Format 2: ship component levels. Absent in format 1. */
  components: z.partialRecord(z.enum(COMPONENT_IDS), z.int().min(0)).optional(),
  streak: z.int().min(0),
  /** How the last Survival levels went. Absent in runs saved before the score of the player. */
  form: z.number().min(0).max(1).optional(),
  purpleDue: z.int().min(0),
  sectorTime: count,
  /** The Endless mission of the level, so loading a save does not draw another. Absent before v0.62.0. */
  mission: missionChoiceSchema.optional(),
  checkpoint: z.object({ level: z.int().min(1), score: z.int().min(0) }).nullable(),
  arsenal: z.object({
    blaster: z.boolean(),
    bullets: z.int().min(0),
    capacity: z.int().min(0),
    energy: count,
    energyCapacity: count,
    /** Absent before v0.45.0, when an energy cell meant a working beam. */
    alienLaser: z.boolean().optional(),
    fabricator: count,
    unlockRolled: z.int().min(0),
  }),
  spawnTable: z.object({
    turnTimer: count,
    clocks: z.partialRecord(collectableKindSchema, z.object({ sinceSpawn: count, misses: z.int().min(0) })),
  }),
  mastery: z.object({
    counters: z.object(Object.fromEntries(MASTERY_COUNTERS.map((c) => [c, count.default(0)])) as Record<MasteryCounter, z.ZodDefault<z.ZodNumber>>),
    badges: z.array(z.string().max(32)),
  }),
  player: z.object({
    lives: z.int().min(0),
    starPower: count,
    health: z
      .object({ shield: count, shieldMax: count, shieldRegen: count, hull: count, hullMax: count })
      .nullable(),
  }),
});

export type RunSnapshot = z.infer<typeof runSnapshotSchema>;

/** The snapshot in a stored text, or null when the text is damaged; the caller says what was lost. */
export function parseSnapshot(text: string): RunSnapshot | null {
  try {
    return runSnapshotSchema.parse(JSON.parse(text));
  } catch (error) {
    if (!(error instanceof SyntaxError || error instanceof z.ZodError)) throw error;
    logger.warning('saves.damaged', errorContext(error));
    return null;
  }
}

export function captureRun(world: World): RunSnapshot {
  const { run, player } = world;
  const a = run.arsenal;
  const h = player.health;
  return {
    mode: run.mode,
    startMode: run.startMode,
    assist: run.assist,
    level: run.level,
    maxLevel: run.maxLevel,
    score: run.score,
    bestScore: run.bestScore,
    bossesDefeated: run.bossesDefeated,
    miniSkills: Object.fromEntries(Object.entries(run.miniSkills).map(([level, skills]) => [level, [...(skills ?? [])]])),
    continues: run.continues,
    playTime: run.playTime,
    unlocks: [...run.unlocks],
    perks: { ...run.perks },
    components: { ...run.components },
    streak: run.streak,
    form: run.pilot.form,
    purpleDue: run.purpleDue,
    sectorTime: run.sectorTime,
    mission: missionChoice(run.plan.mission),
    checkpoint: run.checkpoint === null ? null : { ...run.checkpoint },
    arsenal: {
      blaster: a.blaster,
      bullets: a.bullets,
      capacity: a.capacity,
      energy: a.energy,
      energyCapacity: a.energyCapacity,
      alienLaser: a.alienLaser,
      fabricator: a.fabricator,
      unlockRolled: a.unlockRolled,
    },
    spawnTable: {
      turnTimer: run.spawnTable.turnTimer,
      clocks: Object.fromEntries(Object.entries(run.spawnTable.clocks).map(([k, c]) => [k, { ...c }])),
    },
    mastery: { counters: { ...run.mastery.counters }, badges: [...run.mastery.badges] },
    player: {
      lives: player.lives,
      starPower: player.starPower,
      health: h === null ? null : { shield: h.shield, shieldMax: h.shieldMax, shieldRegen: h.shieldRegen, hull: h.hull, hullMax: h.hullMax },
    },
  };
}

/**
 * The same run back at its latest checkpoint, as "Continue" after a lost level
 * (`continueFromCheckpoint`): the level and score of the checkpoint, a whole
 * ship and full stores, however much today's ship holds. Without a checkpoint
 * the run stays as it is.
 */
export function atCheckpoint(config: Pick<GameConfig, 'arsenal'>, snap: RunSnapshot): RunSnapshot {
  if (snap.checkpoint === null) return snap;
  const { level, score } = snap.checkpoint;
  const h = snap.player.health;
  const { starBlaster, noseBeam } = config.arsenal;
  const back: RunSnapshot = {
    ...snap,
    level,
    score,
    // `restoreRun` takes off what does not fit.
    arsenal: { ...snap.arsenal, bullets: starBlaster.magazine.maxCapacity, energy: noseBeam.energy.maxCapacity },
    player: { ...snap.player, starPower: 0, health: h === null ? null : { ...h, shield: h.shieldMax, hull: h.hullMax } },
  };
  // The mission belongs to the level the run leaves.
  delete back.mission;
  return back;
}

type Levels = NonNullable<RunSnapshot['components']>;

/** Stored levels clamped to each component's steps. */
function clampLevels(config: GameConfig, levels: Levels): Levels {
  return Object.fromEntries(
    Object.entries(levels).map(([id, level]) => [id, Math.min(level, config.endless.components[id as keyof Levels].steps)]),
  );
}

/**
 * Format 1 to 2: levels for the snapshot's hull and capacities, which the
 * snapshot itself still restores exactly. A campaign snapshot has
 * none: its capacities grow by the campaign's own steps.
 */
function migrateComponents(config: GameConfig, snap: RunSnapshot): World['run']['components'] {
  if (snap.mode === 'campaign') return noComponents();
  return componentsFromValues(config.endless, {
    hullMax: snap.player.health?.hullMax ?? 0,
    magazineCapacity: snap.arsenal.capacity,
    energyCapacity: snap.arsenal.energyCapacity,
  });
}

/** The component levels a snapshot holds, for a look at the run without restoring it. */
const snapshotLevels = (config: GameConfig, snap: RunSnapshot): ComponentLevels =>
  snap.components === undefined ? migrateComponents(config, snap) : { ...noComponents(), ...clampLevels(config, snap.components) };

/** The upgrades a snapshot holds, in the shape of the hangar profile. */
export const snapshotUpgrades = (config: GameConfig, snap: RunSnapshot): HangarSnapshot => ({
  counters: snap.mastery.counters,
  badges: snap.mastery.badges,
  magazineCapacity: snap.arsenal.capacity,
  energyCapacity: snap.arsenal.energyCapacity,
  ship: snap.player.health === null ? { shieldMax: 0, shieldRegen: 0, hullMax: 0 } : shipUpgradesOf(snap.player.health),
  components: snapshotLevels(config, snap),
  alienLaser: snap.arsenal.alienLaser ?? snap.arsenal.energyCapacity > 0,
});

export interface RestoreOptions {
  readonly seed: number;
  readonly options: SimulationOptions;
  readonly hangar: HangarSnapshot;
  /** Whether the campaign is finished, which earns the opening perk of Survival. */
  readonly bonusPerk?: boolean;
  /** The account's tokens of the kinds that may drop; omitted where none can. */
  readonly tokens?: Partial<TokenPurse>;
  /** A Santa Adventure run goes on: what the server keeps wins over the snapshot. */
  readonly santa?: SantaEntry;
}

/**
 * A new world at the snapshot's level with its carried state. Loading a
 * save counts as a continue (decision 4).
 */
export function restoreRun(config: GameConfig, snap: RunSnapshot, opts: RestoreOptions): World {
  const world = createWorld(config, {
    seed: opts.seed,
    mode: snap.startMode,
    assist: snap.assist,
    startLevel: snap.level,
    options: opts.options,
    hangar: opts.hangar,
    ...(opts.bonusPerk === undefined ? {} : { bonusPerk: opts.bonusPerk }),
    ...(opts.tokens === undefined ? {} : { tokens: opts.tokens }),
    ...(opts.santa === undefined ? {} : { santa: opts.santa }),
  });
  const run = world.run;
  const mode: GameMode = snap.mode;
  run.mode = mode;
  run.maxLevel = snap.maxLevel;
  run.score = snap.score;
  run.bestScore = snap.bestScore;
  run.bossesDefeated = snap.bossesDefeated;
  run.miniSkills = { ...snap.miniSkills };
  run.continues = snap.continues + 1;
  run.playTime = snap.playTime;
  run.unlocks = new Set(snap.unlocks);
  run.perks = { ...snap.perks };
  run.components = snap.components === undefined ? migrateComponents(config, snap) : { ...run.components, ...clampLevels(config, snap.components) };
  if (mode === 'campaign') run.components.ammoMagazine = Math.max(run.components.ammoMagazine, componentsFromHangar(config.endless, opts.hangar).ammoMagazine);
  run.streak = snap.streak;
  run.pilot.form = snap.form ?? config.difficulty.pilot.start;
  run.purpleDue = snap.purpleDue;
  run.sectorTime = snap.sectorTime;
  run.checkpoint = snap.checkpoint === null ? null : { ...snap.checkpoint };
  // A run saved before the Alien Laser keeps the beam it could already fire.
  const alienLaser = snap.arsenal.alienLaser ?? snap.arsenal.energyCapacity > 0;
  run.arsenal = {
    ...run.arsenal,
    ...snap.arsenal,
    alienLaser,
    cooldown: 0,
    unlockTimer: null,
    beam: { status: 'ready', timer: 0, dual: false, powerDown: 0, previousSegments: [] },
  };
  const tableId = opts.santa === undefined ? mode : 'santa';
  const table = newSpawnTable(config, tableId);
  for (const [kind, clock] of Object.entries(snap.spawnTable.clocks)) {
    const parsed = collectableKindSchema.safeParse(kind);
    if (!parsed.success || !(parsed.data in table.clocks)) continue;
    // The server knows only the time of this visit to the event, so what play earns begins again.
    if (opts.santa !== undefined && config.spawnTables[tableId].items[parsed.data]?.earned === true) continue;
    table.clocks[parsed.data] = { ...clock };
  }
  run.spawnTable = { ...table, turnTimer: snap.spawnTable.turnTimer };
  // Upgrades earned since the save stay (owner, 2026-12-28): a save holds the level, not the ship.
  run.mastery = {
    counters: Object.fromEntries(MASTERY_COUNTERS.map((c) => [c, Math.max(snap.mastery.counters[c], opts.hangar.counters[c])])) as Record<MasteryCounter, number>,
    badges: new Set([...snap.mastery.badges, ...opts.hangar.badges]),
  };
  world.player.lives = snap.player.lives;
  world.player.starPower = snap.player.starPower;
  const h = snap.player.health;
  world.player.health = h === null ? null : { ...h, contactGrace: 0 };
  world.powers.shield = newPower(run.unlocks.has('shield'));
  world.powers.ionPulse = newPower(run.unlocks.has('ionPulse'));
  if (mode === 'endless' && opts.santa === undefined) fitComponents(world);
  run.arsenal.bullets = Math.min(run.arsenal.bullets, run.arsenal.capacity);
  run.arsenal.energy = Math.min(run.arsenal.energy, run.arsenal.energyCapacity);
  if (opts.santa !== undefined) enterSanta(world, opts.santa);
  if (snap.mission !== undefined) run.plan = planLevel(config, snap.level, world.rng, { keep: snap.mission });
  planFirstLevel(world);
  startLevel(world);
  return world;
}
