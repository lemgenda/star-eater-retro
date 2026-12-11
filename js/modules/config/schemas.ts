/**
 * Zod schemas for every data file. Types are derived with z.infer so the
 * schema is the single definition of both validation and type.
 */
import * as z from 'zod';
import { fraction, nonNegative, positive } from './schema-primitives.ts';
const range = z.tuple([nonNegative, nonNegative]);

// ---------------------------------------------------------------- enemies

export const ARCHETYPES = ['rammer', 'shooter', 'beamShooter', 'destroyer'] as const;
export const VARIANTS = ['teal', 'silver', 'blue', 'pink'] as const;
export const ENEMY_TYPE_IDS = ARCHETYPES.flatMap((a) =>
  VARIANTS.map((v) => `${a}.${v}` as const),
);

export const MOVEMENT_IDS = [
  'wander',
  'alternatingPursuit',
  'pressurePursuit',
  'flank',
  'strafe',
  'orbit',
  'figureEight',
  'blindSpot',
  'interceptPosition',
] as const;

export const AIM_LEVELS = ['current', 'lead', 'intercept', 'interceptBiased'] as const;

export const archetypeSchema = z.enum(ARCHETYPES);
export const variantSchema = z.enum(VARIANTS);
export const enemyTypeIdSchema = z.enum(
  ENEMY_TYPE_IDS as [(typeof ENEMY_TYPE_IDS)[number], ...(typeof ENEMY_TYPE_IDS)[number][]],
);
export const movementIdSchema = z.enum(MOVEMENT_IDS);
export const aimLevelSchema = z.enum(AIM_LEVELS);

export const ramAttackSchema = z.object({
  kind: z.literal('ram'),
  windup: positive,
  chargeSpeed: positive,
  chargeDistance: positive,
  steerDegPerSec: nonNegative,
  cooldown: positive,
});

export const burstAttackSchema = z.object({
  kind: z.literal('burst'),
  shots: z.int().min(1),
  spreadDeg: nonNegative,
  projectileSpeed: positive,
  range: positive,
  windup: positive,
  cooldown: positive,
});

export const beamAttackSchema = z.object({
  kind: z.literal('beam'),
  telegraph: positive,
  active: positive,
  length: positive,
  width: positive,
  hitWidth: positive,
  sweepDeg: nonNegative,
  trackDegPerSec: nonNegative,
  cooldown: positive,
});

export const dualAttackSchema = z.object({
  kind: z.literal('dual'),
  burst: burstAttackSchema,
  beam: beamAttackSchema,
  burstWeight: fraction,
  cooldown: positive,
});

export const attackSchema = z.discriminatedUnion('kind', [
  ramAttackSchema,
  burstAttackSchema,
  beamAttackSchema,
  dualAttackSchema,
]);

export const enemyDefSchema = z.object({
  id: enemyTypeIdSchema,
  index: z.int().min(1).max(16),
  levels: z.tuple([z.int().min(1), z.int().min(1)]),
  hp: z.int().min(1),
  speed: positive,
  size: positive,
  points: z.int().min(0),
  movement: movementIdSchema,
  aim: aimLevelSchema,
  rangeBand: range.nullable(),
  attack: attackSchema,
  sprite: z.string().min(1),
  color: z.string().regex(/^#[0-9a-f]{6}$/),
  pips: z.int().min(1).max(4),
});

export const enemiesFileSchema = z.object({
  enemies: z.array(enemyDefSchema).length(16),
});

// ---------------------------------------------------------------- bosses

export const BOSS_IDS = [
  'meteorCommander',
  'skullReaper',
  'theMachine',
  'biohazardTitan',
  'cosmicHorror',
] as const;
export const bossIdSchema = z.enum(BOSS_IDS);

export const REWARD_IDS = ['radar', 'shield', 'ionPulse', 'extendedPower', 'endless', 'ammoStorage', 'energyStorage'] as const;
export const rewardIdSchema = z.enum(REWARD_IDS);

const p = {
  meteorSpread: z.object({ count: z.int().min(1), speed: positive }),
  orbitalStrike: z.object({
    track: positive,
    lock: positive,
    active: positive,
    width: positive,
  }),
  bigMeteor: z.object({
    speed: positive,
    splitAfter: positive,
    splitCount: z.int().min(1),
    splitSpeed: positive,
  }),
  skullBarrage: z.object({ count: z.int().min(1), speed: positive }),
  reaperSweep: z.object({ gapTelegraph: positive, speed: positive, gap: positive }),
  deathSpiral: z.object({
    arms: z.int().min(1),
    rotateDeg: positive,
    rate: positive,
    duration: positive,
    speed: positive,
  }),
  rotatingLasers: z.object({
    arms: z.int().min(1),
    rotateDeg: positive,
    duration: positive,
    telegraph: positive,
    length: positive,
  }),
  missileBarrage: z.object({
    count: z.int().min(1),
    speed: positive,
    turnDeg: positive,
    life: positive,
  }),
  laserGrid: z.object({
    lanes: z.int().min(1),
    telegraph: positive,
    active: positive,
    gap: positive,
    laneWidth: positive,
  }),
  summon: z.object({
    count: z.int().min(1),
    typeMin: z.int().min(1).max(16),
    typeMax: z.int().min(1).max(16),
  }),
  toxicClouds: z.object({
    count: z.int().min(1),
    radius: positive,
    telegraph: positive,
    linger: positive,
  }),
  acidRain: z.object({
    drops: z.int().min(1),
    waves: z.int().min(1),
    telegraph: positive,
    radius: positive,
  }),
  tentacleWhip: z.object({
    lanes: z.int().min(1),
    telegraph: positive,
    active: positive,
    width: positive,
  }),
  cosmicRay: z.object({
    duration: positive,
    trackDeg: positive,
    telegraph: positive,
    length: positive,
  }),
  voidBlast: z.object({ charge: positive, radius: positive }),
  blackHole: z.object({
    duration: positive,
    pull: positive,
    radius: positive,
    eyes: z.int().min(1),
  }),
  realityWarp: z.object({ duration: positive, countdown: positive }),
} as const;

export const BOSS_ATTACK_IDS = Object.keys(p) as (keyof typeof p)[];
export type BossAttackId = keyof typeof p;
export const bossAttackParamSchemas = p;

const entry = <K extends BossAttackId>(id: K) =>
  z.object({
    attack: z.literal(id),
    weight: nonNegative,
    ownCooldown: positive.optional(),
    params: p[id],
  });

export const weightedBossAttackSchema = z.discriminatedUnion('attack', [
  entry('meteorSpread'),
  entry('orbitalStrike'),
  entry('bigMeteor'),
  entry('skullBarrage'),
  entry('reaperSweep'),
  entry('deathSpiral'),
  entry('rotatingLasers'),
  entry('missileBarrage'),
  entry('laserGrid'),
  entry('summon'),
  entry('toxicClouds'),
  entry('acidRain'),
  entry('tentacleWhip'),
  entry('cosmicRay'),
  entry('voidBlast'),
  entry('blackHole'),
  entry('realityWarp'),
]);

export const phaseSchema = z.object({
  cooldownScale: positive,
  telegraphScale: positive,
  attacks: z.array(weightedBossAttackSchema).min(1),
});

const anchor = z.tuple([fraction, fraction]);

export const bossMovementSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('patrol'), speed: positive, band: z.tuple([fraction, fraction]) }),
  z.object({
    kind: z.literal('dash'),
    speed: positive,
    rest: positive,
    band: z.tuple([fraction, fraction]),
  }),
  z.object({
    kind: z.literal('anchors'),
    speed: positive,
    anchors: z.array(anchor).min(1),
    relocate: range,
  }),
  z.object({ kind: z.literal('pursue'), speed: positive, keepDistance: positive }),
  z.object({
    kind: z.literal('teleport'),
    anchors: z.array(anchor).min(1),
    interval: positive,
    fade: positive,
  }),
]);

export const vulnerabilitySchema = z.union([
  z.object({ after: z.enum(BOSS_ATTACK_IDS as [BossAttackId, ...BossAttackId[]]), duration: positive }),
  z.object({ during: z.enum(BOSS_ATTACK_IDS as [BossAttackId, ...BossAttackId[]]) }),
]);

export const bossDefSchema = z.object({
  id: bossIdSchema,
  level: z.int().min(1),
  hp: z.int().min(1),
  bombDamage: z.int().min(1),
  size: positive,
  reward: rewardIdSchema,
  /** A second reward granted with the first (Biohazard Titan: the magazine). */
  bonusReward: rewardIdSchema.optional(),
  score: z.int().min(0),
  enrageAfter: positive,
  baseCooldown: positive,
  sprite: z.string().min(1),
  color: z.string().regex(/^#[0-9a-f]{6}$/),
  movement: bossMovementSchema,
  vulnerability: z.array(vulnerabilitySchema),
  phases: z.tuple([phaseSchema, phaseSchema, phaseSchema]),
});

export const bossesFileSchema = z.object({
  bosses: z.array(bossDefSchema).length(5),
});

// ---------------------------------------------------------------- progression

export const tierSchema = z.object({
  levels: z.tuple([z.int().min(1), z.int().min(1)]),
  newType: enemyTypeIdSchema,
  counts: z.array(z.int().min(1)).min(1),
  tokens: z.int().min(1),
});

export const progressionFileSchema = z.object({
  tiers: z.array(tierSchema).min(1),
  composition: z.object({ newTypeShare: fraction, recentTypes: z.int().min(1) }),
  bossLevels: z.array(z.object({ level: z.int().min(1), boss: bossIdSchema })).length(5),
  mixed: z.object({
    levels: z.tuple([z.int().min(1), z.int().min(1)]),
    counts: z.array(z.int().min(1)),
    typeMin: z.int().min(1).max(16),
    typeMax: z.int().min(1).max(16),
    tokens: z.int().min(1),
  }),
  endless: z.object({
    startLevel: z.int().min(1),
    populationBase: z.int().min(1),
    populationStep: z.int().min(1),
    populationCap: z.int().min(1),
    speedPerLevel: nonNegative,
    speedCap: positive,
    cooldownPerLevel: nonNegative,
    cooldownFloor: positive,
    tokens: z.int().min(1),
    tokensLate: z.int().min(1),
    tokensLateFrom: z.int().min(1),
    scorePerLevel: nonNegative,
    miniBossEvery: z.int().min(1),
    miniBossFirst: z.int().min(1),
    miniBossRandomFrom: z.int().min(1),
    miniBossHpScale: fraction,
    miniBossCooldownDivisor: positive,
    doubleBossFrom: z.int().min(1),
    doubleBossChance: fraction,
  }),
});

// ---------------------------------------------------------------- game rules

const statsShield = z.object({ duration: positive, cooldown: positive, freeze: positive });
const statsIon = z.object({ radius: positive, damage: z.int().min(1), cooldown: positive });

export const COLLECTABLE_KINDS = [
  'goldStar',
  'greenStar',
  'blueStar',
  'purpleStar',
  'redRocket',
  'azureBomb',
  'starBlaster',
  'bullet',
  'ammoStorage',
  'weldingSet',
  'hullPlate',
  'shieldUpgrade',
  'bulletPack',
  'batteryPack',
  'batteryBank',
  'saveToken',
  'loadToken',
] as const;
export const collectableKindSchema = z.enum(COLLECTABLE_KINDS);

/** Kinds rolled by the timed spawn table on normal levels. */
export const SPAWN_TABLE_KINDS = ['greenStar', 'blueStar', 'redRocket', 'bullet', 'ammoStorage'] as const;
export type SpawnTableKind = (typeof SPAWN_TABLE_KINDS)[number];

const spawnTableItem = z.object({
  rarity: z.int().min(1),
  cooldown: positive,
  recovery: nonNegative,
  fromLevel: z.int().min(1),
});

const spawnTableSchema = z.object({
  spawnTime: positive,
  maxSpawn: z.int().min(1),
  baseChance: fraction,
  spread: fraction,
  items: z.object({
    greenStar: spawnTableItem,
    blueStar: spawnTableItem,
    redRocket: spawnTableItem,
    bullet: spawnTableItem,
    ammoStorage: spawnTableItem,
  }),
});

const collectableDef = z.object({
  life: positive,
  max: z.int().min(1),
  radius: positive,
  sprite: z.string().min(1),
});

export const gameFileSchema = z.object({
  arena: z.object({
    width: positive,
    height: positive,
    wallMargin: nonNegative,
    spawnWallMargin: nonNegative,
  }),
  spawnSafety: z.object({
    enemy: positive,
    goldStar: positive,
    bomb: positive,
    bombFromBoss: positive,
  }),
  physics: z.object({
    thrust: positive,
    turnRate: positive,
    drag: nonNegative,
    brakeDrag: nonNegative,
    gravity: z.object({ x: z.number(), y: z.number() }),
    wallBounce: fraction,
  }),
  player: z.object({
    size: positive,
    hurtRadius: positive,
    pickupRadius: positive,
    maxSpeed: positive,
    startLives: z.int().min(1),
    maxLives: z.int().min(1),
    invulnerability: positive,
    mercyRadius: positive,
    inputBuffer: positive,
    assistLives: z.int().min(0),
    assistSpeed: positive,
  }),
  scoring: z.object({
    goldStar: z.int(),
    greenStar: z.int(),
    blueStar: z.int(),
    purplePerEnemy: z.int(),
    azureBomb: z.int(),
    starPowerKillBonus: z.int(),
    comboThreshold: z.int().min(1),
    comboMultiplier: z.int(),
    levelClearPerLevel: z.int(),
    noHitPerLevel: z.int(),
    bossNoHitShare: fraction,
  }),
  combo: z.object({ window: positive }),
  levelFlow: z.object({
    intro: positive,
    clear: positive,
    bossIntro: positive,
    bossDefeat: positive,
    goal: z.int().min(1),
    spawnStagger: nonNegative,
    portal: positive,
    respawnDelay: positive,
  }),
  collectables: z.object({
    kinds: z.object({
      goldStar: collectableDef,
      greenStar: collectableDef,
      blueStar: collectableDef,
      purpleStar: collectableDef,
      redRocket: collectableDef,
      azureBomb: collectableDef,
      starBlaster: collectableDef,
      bullet: collectableDef,
      ammoStorage: collectableDef,
      weldingSet: collectableDef,
      hullPlate: collectableDef,
      shieldUpgrade: collectableDef,
      bulletPack: collectableDef,
      batteryPack: collectableDef,
      batteryBank: collectableDef,
      saveToken: collectableDef,
      loadToken: collectableDef,
    }),
    blinkLast: positive,
    gold: z.object({ base: positive, perLevel: nonNegative, min: positive, firstDelay: positive }),
    purple: z.object({
      fromLevel: z.int().min(1),
      combo: z.int().min(1),
      maxPerLevel: z.int().min(1),
    }),
    spawnTable: spawnTableSchema,
    boss: z.object({
      bombEvery: positive,
      bombCount: z.int().min(1),
      bombFadeIn: positive,
      greenEvery: positive,
      greenLife: positive,
      blueEvery: positive,
      blueLife: positive,
      blueFromPhase: z.int().min(1).max(3),
    }),
  }),
  powerups: z.object({
    starPower: z.object({ duration: positive, bossKnockback: positive }),
    shield: z.object({
      base: statsShield,
      extended: statsShield,
      radius: positive,
      knockback: positive,
      bossKnockback: positive,
    }),
    ionPulse: z.object({
      base: statsIon,
      extended: statsIon,
      expandTime: positive,
      glow: positive,
    }),
    radar: z.object({
      base: z.object({ warning: positive }),
      extended: z.object({ warning: positive }),
      pingInterval: positive,
    }),
    freeze: z.object({ duration: positive, bossSlow: fraction }),
    purple: z.object({ waveSpeed: positive, respawnPause: positive }),
  }),
  bossRules: z.object({
    phase2: fraction,
    phase3: fraction,
    transition: positive,
    minTelegraph: positive,
    vulnerableMultiplier: positive,
    ionPulseHits: positive,
    starPowerHits: positive,
    eyeHits: positive,
    wallBoost: positive,
    wallBoostTime: positive,
    enrageScale: positive,
    minionCap: z.int().min(1),
    contactKnockback: positive,
  }),
  director: z.object({
    tokenRecheck: positive,
    tokenRelease: nonNegative,
    slots: z.int().min(3),
    enemyProjectileCap: z.int().min(1),
  }),
  projectiles: z.object({
    burstRadius: positive,
    meteorRadius: positive,
    bigMeteorRadius: positive,
    skullRadius: positive,
    missileRadius: positive,
  }),
  scoreBounds: z.object({
    comboCapPerLevel: z.int().min(0),
    maxKillPointsPerSecond: z.array(
      z.object({ fromLevel: z.int().min(1), value: nonNegative }),
    ),
    minSecondsPerLevel: positive,
    minSecondsPerBoss: positive,
  }),
});

// ---------------------------------------------------------------- sound effects

/** Sound effect ids (design spec Section 17). */
export const SOUND_IDS = [
  'player-collect-star',
  'collectable-freeze',
  'player-powerup',
  'collectable-purple',
  'collectable-life',
  'collectable-bomb',
  'collectable-expire',
  'combo-up',
  'boss-hit',
  'player-hit',
  'player-die',
  'shield-block',
  'enemy-spawn',
  'enemy-ram',
  'enemy-shoot',
  'enemy-laser',
  'enemy-die',
  'enemy-frozen',
  'power-up-shield',
  'power-up-ion-pulse',
  'power-up-radar',
  'power-up-ready',
  'star-power-end',
  'boss-intro',
  'boss-laser-charge',
  'boss-laser-fire',
  'boss-meteor',
  'boss-spread-fire',
  'boss-toxic-release',
  'boss-summon',
  'boss-phase',
  'boss-vulnerable',
  'boss-explode',
  'ui-level-up',
  'ui-unlock',
  'ui-checkpoint',
  'boss-warp',
  'ui-game-over',
  'ui-click',
] as const;
export const soundIdSchema = z.enum(SOUND_IDS);

const audioFileName = z.string().regex(/^[a-z0-9-]+$/);

export const sampleSchema = z.object({
  file: audioFileName,
  gain: z.number().positive().max(4),
  maxSeconds: positive.optional(),
  maxVoices: z.int().min(1).max(8).optional(),
});

export const soundsFileSchema = z.object({
  /** Format ladder, best first: the first one the browser can play is used. */
  ladder: z.array(z.object({ ext: z.string().regex(/^[a-z0-9]+$/), mime: z.string().min(1) })).min(1),
  fadeOut: positive,
  samples: z.partialRecord(soundIdSchema, sampleSchema),
  thrust: z.object({ file: audioFileName, gain: z.number().positive().max(4) }),
});

// ---------------------------------------------------------------- music

/** Music variants: one per context (data/music.json). */
export const MUSIC_IDS = ['level', 'endless', 'victory', 'gameOver', ...BOSS_IDS.map((b) => `boss.${b}` as const)] as const;
export const musicIdSchema = z.enum(MUSIC_IDS);

export const WAVES = ['sine', 'triangle', 'square', 'sawtooth', 'pulse12', 'pulse25', 'noise'] as const;

const sweepFilterSchema = z.object({
  type: z.enum(['lowpass', 'highpass', 'bandpass']),
  hz: positive,
  q: positive,
  toHz: positive.optional(),
  time: positive.optional(),
});

export const instrumentSchema = z.object({
  wave: z.enum(WAVES),
  gain: fraction,
  attack: positive,
  decay: positive,
  sustain: fraction,
  release: positive,
  fixedHz: positive.optional(),
  pitchDrop: z.object({ ratio: z.number().min(1), time: positive }).optional(),
  vibrato: z.object({ rate: positive, cents: positive }).optional(),
  unison: positive.optional(),
  filter: sweepFilterSchema.optional(),
});

export const partSchema = z.object({
  instrument: z.string().min(1),
  /** Space-separated tokens per bar: a note (A4, G#5), "-" holds, "." rests, "x"/"X" hits. */
  bars: z.array(z.string().min(1)).min(1),
});

export const musicVariantSchema = z.object({
  bpm: z.number().min(60).max(220),
  transpose: z.int().min(-12).max(12),
  /** Layer 0 always plays; layers 1 and 2 join at higher intensity. */
  layers: z.array(z.array(z.string().min(1)).min(1)).min(1).max(3),
  instruments: z.record(z.string(), z.string()).optional(),
});

export const musicFileSchema = z.object({
  stepsPerBar: z.int().min(4),
  bars: z.int().min(1),
  instruments: z.record(z.string(), instrumentSchema),
  parts: z.record(z.string(), partSchema),
  variants: z.record(musicIdSchema, musicVariantSchema),
});

// ---------------------------------------------------------------- types

export type Archetype = z.infer<typeof archetypeSchema>;
export type Variant = z.infer<typeof variantSchema>;
export type EnemyTypeId = z.infer<typeof enemyTypeIdSchema>;
export type MovementId = z.infer<typeof movementIdSchema>;
export type AimLevel = z.infer<typeof aimLevelSchema>;
export type RamAttack = z.infer<typeof ramAttackSchema>;
export type BurstAttack = z.infer<typeof burstAttackSchema>;
export type BeamAttack = z.infer<typeof beamAttackSchema>;
export type DualAttack = z.infer<typeof dualAttackSchema>;
export type AttackDef = z.infer<typeof attackSchema>;
export type EnemyDef = z.infer<typeof enemyDefSchema>;
export type BossId = z.infer<typeof bossIdSchema>;
export type RewardId = z.infer<typeof rewardIdSchema>;
export type WeightedBossAttack = z.infer<typeof weightedBossAttackSchema>;
export type BossAttackParams<K extends BossAttackId> = z.infer<(typeof p)[K]>;
export type PhaseDef = z.infer<typeof phaseSchema>;
export type BossMovementDef = z.infer<typeof bossMovementSchema>;
export type VulnerabilityRule = z.infer<typeof vulnerabilitySchema>;
export type BossDef = z.infer<typeof bossDefSchema>;
export type TierDef = z.infer<typeof tierSchema>;
export type ProgressionDef = z.infer<typeof progressionFileSchema>;
export type GameRules = z.infer<typeof gameFileSchema>;
export type CollectableKind = z.infer<typeof collectableKindSchema>;
export type MusicId = z.infer<typeof musicIdSchema>;
export type Wave = (typeof WAVES)[number];
export type InstrumentDef = z.infer<typeof instrumentSchema>;
export type PartDef = z.infer<typeof partSchema>;
export type MusicVariant = z.infer<typeof musicVariantSchema>;
export type MusicFile = z.infer<typeof musicFileSchema>;
export type SoundId = z.infer<typeof soundIdSchema>;
export type SampleDef = z.infer<typeof sampleSchema>;
export type SoundsFile = z.infer<typeof soundsFileSchema>;
