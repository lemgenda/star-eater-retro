/**
 * Zod schemas for every data file. Types are derived with z.infer so the
 * schema is the single definition of both validation and type.
 */
import * as z from 'zod';
import { fraction, nonNegative, positive, rarityLevel } from './schema-primitives.ts';
const range = z.tuple([nonNegative, nonNegative]);

// ---------------------------------------------------------------- enemies

const ARCHETYPES = ['rammer', 'shooter', 'beamShooter', 'destroyer'] as const;
const VARIANTS = ['teal', 'silver', 'blue', 'pink'] as const;
export const ENEMY_TYPE_IDS = ARCHETYPES.flatMap((a) =>
  VARIANTS.map((v) => `${a}.${v}` as const),
);

const MOVEMENT_IDS = [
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

const AIM_LEVELS = ['current', 'lead', 'intercept', 'interceptBiased'] as const;

export const enemyTypeIdSchema = z.enum(
  ENEMY_TYPE_IDS as [(typeof ENEMY_TYPE_IDS)[number], ...(typeof ENEMY_TYPE_IDS)[number][]],
);
export const movementIdSchema = z.enum(MOVEMENT_IDS);
export const aimLevelSchema = z.enum(AIM_LEVELS);

const ramAttackSchema = z.object({
  kind: z.literal('ram'),
  windup: positive,
  chargeSpeed: positive,
  chargeDistance: positive,
  steerDegPerSec: nonNegative,
  cooldown: positive,
});

const burstAttackSchema = z.object({
  kind: z.literal('burst'),
  shots: z.int().min(1),
  spreadDeg: nonNegative,
  projectileSpeed: positive,
  range: positive,
  windup: positive,
  cooldown: positive,
});

const beamAttackSchema = z.object({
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

const dualAttackSchema = z.object({
  kind: z.literal('dual'),
  burst: burstAttackSchema,
  beam: beamAttackSchema,
  burstWeight: fraction,
  cooldown: positive,
});

const attackSchema = z.discriminatedUnion('kind', [
  ramAttackSchema,
  burstAttackSchema,
  beamAttackSchema,
  dualAttackSchema,
]);

const enemyDefSchema = z.object({
  id: enemyTypeIdSchema,
  index: z.int().min(1).max(16),
  /** The campaign levels of this type's showcase tier (spec 11.1). */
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

/** A factor that follows the score of the player, from 0 to 1. */
const byScore = z.object({ start: positive, perScore: nonNegative });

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

const BOSS_ATTACK_IDS = Object.keys(p) as (keyof typeof p)[];
export type BossAttackId = keyof typeof p;
export const bossAttackIdSchema = z.enum(BOSS_ATTACK_IDS as [BossAttackId, ...BossAttackId[]]);

const entry = <K extends BossAttackId>(id: K) =>
  z.object({
    attack: z.literal(id),
    weight: nonNegative,
    ownCooldown: positive.optional(),
    params: p[id],
  });

const weightedBossAttackSchema = z.discriminatedUnion('attack', [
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

const phaseSchema = z.object({
  cooldownScale: positive,
  telegraphScale: positive,
  attacks: z.array(weightedBossAttackSchema).min(1),
});

const anchor = z.tuple([fraction, fraction]);

const bossMovementSchema = z.discriminatedUnion('kind', [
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

const vulnerabilitySchema = z.union([
  z.object({ after: bossAttackIdSchema, duration: positive }),
  z.object({ during: bossAttackIdSchema }),
]);

const bossDefSchema = z.object({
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

/** A showcase tier; its levels are the new type's `levels` in enemies.json. */
const tierSchema = z.object({
  newType: enemyTypeIdSchema,
  counts: z.array(z.int().min(1)).min(1),
  tokens: z.int().min(1),
});

export const progressionFileSchema = z.object({
  tiers: z.array(tierSchema).min(1),
  composition: z.object({ newTypeShare: fraction, recentTypes: z.int().min(1) }),
  /** A campaign level of `from` enemies or more sends every second one `after` seconds into play. */
  groups: z.object({ from: z.int().min(2), after: positive }),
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
    bossEvery: z.int().min(1),
    bossFirst: z.int().min(1),
    bossRandomFrom: z.int().min(1),
    /** The hull of each big boss on the first boss level, with an average player. */
    bossHull: z.record(z.enum(BOSS_IDS), positive),
    /** Share of that hull by the score of the player, from 0 to 1. */
    bossHullByScore: byScore,
    /** How fast it attacks by the same score. */
    bossPaceByScore: byScore,
    bossCooldownDivisor: positive,
    /** The most bosses, each of another kind, a boss level may have; the number is random up to it. */
    bossCounts: z.array(z.object({ fromLevel: z.int().min(1), max: z.int().min(1).max(5) })).min(1),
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
  'santaLife',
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
  'structuralElement',
  'armourPlate',
  'shieldGenerator',
  'engineParts',
  'starEnergy',
  'alienLaser',
  'present',
  'nickToken',
  'pilotToken',
  'berserkerSupport',
  'sentinelSupport',
  'pirateSupport',
] as const;
export const collectableKindSchema = z.enum(COLLECTABLE_KINDS);

/** Kinds rolled by the timed spawn table on normal levels. */
export const SPAWN_TABLE_KINDS = ['greenStar', 'blueStar', 'redRocket', 'bullet', 'ammoStorage', 'santaLife'] as const;

/** A campaign spawn table item: its cooldown and recovery come from its rarity. */
const spawnTableItem = z.object({
  rarity: rarityLevel,
  fromLevel: z.int().min(1),
});

const rarityEntry = z.object({ cooldown: positive, recovery: positive });
/** Spawn cooldown and recovery per rarity, shared by both spawn tables. */
const rarityTableSchema = z.object({
  '1': rarityEntry,
  '2': rarityEntry,
  '3': rarityEntry,
  '4': rarityEntry,
  '5': rarityEntry,
  '6': rarityEntry,
  '7': rarityEntry,
  '8': rarityEntry,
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
    santaLife: spawnTableItem,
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
/** A pickup that adds an amount (bullets or energy) in both modes. */
const amountCollectableDef = collectableDef.extend({ amount: z.int().min(1) });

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
      santaLife: collectableDef,
      azureBomb: collectableDef,
      starBlaster: collectableDef,
      bullet: amountCollectableDef,
      ammoStorage: collectableDef,
      weldingSet: collectableDef,
      hullPlate: collectableDef,
      shieldUpgrade: collectableDef,
      bulletPack: amountCollectableDef,
      batteryPack: amountCollectableDef,
      batteryBank: collectableDef,
      saveToken: collectableDef,
      loadToken: collectableDef,
      structuralElement: collectableDef,
      armourPlate: collectableDef,
      shieldGenerator: collectableDef,
      engineParts: collectableDef,
      starEnergy: collectableDef,
      alienLaser: collectableDef,
      present: collectableDef,
      nickToken: collectableDef,
      pilotToken: collectableDef,
      berserkerSupport: collectableDef,
      sentinelSupport: collectableDef,
      pirateSupport: collectableDef,
    }),
    blinkLast: positive,
    /** Kinds that chime and get an arena-edge marker while on the field. */
    rareCue: z.array(collectableKindSchema),
    gold: z.object({ base: positive, perLevel: nonNegative, min: positive, firstDelay: positive }),
    purple: z.object({
      fromLevel: z.int().min(1),
      combo: z.int().min(1),
      maxPerLevel: z.int().min(1),
    }),
    rarities: rarityTableSchema,
    /**
     * Rarities above `fromRarity` (spec 20.8, P-10):
     * cooldown = `cooldown` x (r / fromRarity) ^ `exponent`, recovery = `product` / cooldown.
     */
    rarityFit: z.object({ fromRarity: z.literal(8), cooldown: positive, exponent: positive, product: positive }),
    spawnTable: spawnTableSchema,
    /** In the table of every mode, for signed-in players; the first one takes a full cooldown of play. */
    everyMode: z.object({ pilotToken: z.object({ rarity: z.int().min(1) }) }),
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
    critical: fraction,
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

/** What can strike after a warning: the danger zones, the beams and the big meteor that bursts. */
export const STRIKE_IDS = [
  'orbital', 'sweep', 'laserLane', 'toxicCloud', 'acidDrop', 'tentacle', 'voidBlast', 'blackHole',
  'enemy', 'rotLaser', 'cosmicRay', 'bigMeteor',
] as const;
export type StrikeId = (typeof STRIKE_IDS)[number];

/** Sound effect ids (design spec Section 17). */
export const SOUND_IDS = [
  'player-collect-star',
  'collectable-freeze',
  'player-powerup',
  'collectable-purple',
  'collectable-life',
  'collectable-bomb',
  'collectable-expire',
  'collectable-rare',
  'collectable-refused',
  'ammo-pickup',
  'energy-pickup',
  'part-pickup',
  'part-raised',
  'capacity-up',
  'token-pickup',
  'scrap-pickup',
  'weapon-unlocked',
  'combo-up',
  'player-blaster',
  'player-beam',
  'beam-locked',
  'shot-hit',
  'player-hit',
  'player-burn',
  'player-die',
  'power-up-shield',
  'shield-block',
  'shield-down',
  'power-up-ion-pulse',
  'power-up-radar',
  'power-up-ready',
  'star-power-end',
  'mastery-badge',
  'enemy-spawn',
  'enemy-ram',
  'enemy-shoot',
  'enemy-laser',
  'enemy-die',
  'enemy-die-big',
  'enemy-frozen',
  'boss-intro',
  'boss-hit',
  'boss-phase',
  'boss-critical',
  'boss-vulnerable',
  'boss-explode',
  'wave-start',
  'wave-cleared',
  'perk-offer',
  'perk-chosen',
  'ui-level-up',
  'ui-unlock',
  'ui-checkpoint',
  'ui-game-over',
  'ui-click',
  'ui-metal-click',
  'ui-hover',
  'ui-tab',
  'ui-switch',
  'ui-slide',
  'ui-open',
  'ui-close',
  // A boss attack begins; what strikes after its warning.
  ...BOSS_ATTACK_IDS.map((id) => `attack.${id}` as const),
  ...STRIKE_IDS.map((id) => `strike.${id}` as const),
] as const;
export type SoundId = (typeof SOUND_IDS)[number];

/** Sounds that go on for as long as something does. */
export const LOOP_IDS = ['engine', 'brake', 'shield', 'beam', 'alarm'] as const;
export type LoopId = (typeof LOOP_IDS)[number];

const hertz = z.number().min(20).max(20_000);

/** One voice of an old sound chip: a pulse, a stepped triangle or noise. */
const chipVoiceSchema = z.object({
  wave: z.enum(['pulse', 'triangle', 'noise', 'metal']),
  /** Share of the time a pulse is up: 0.5 is hollow, 0.125 thin. */
  duty: z.number().min(0.05).max(0.5).default(0.5),
  /** Pitches played one after the other, `step` seconds each; the last one stays. For noise the speed of its steps. */
  hz: z.array(hertz).min(1),
  step: positive.default(0.05),
  /** The pitch slides to this many times itself by the end. */
  slide: positive.default(1),
  /** Seconds after the start of the sound. */
  at: nonNegative.default(0),
  length: positive,
  level: z.number().positive().max(2).default(1),
  attack: positive.default(0.002),
  /** Share of the length at full level before it fades. */
  hold: z.number().min(0).max(1).default(0),
  /** How steeply it fades: 1 is even, more is quicker at first; 0 does not fade. */
  fade: nonNegative.default(1.5),
  /** Swings a second, and how far in half tones. */
  vibrato: z.tuple([positive, positive]).optional(),
  /** Dulls everything above this pitch; slides to `cutTo`. */
  cut: hertz.default(6000),
  cutTo: hertz.optional(),
});
export type ChipVoice = z.infer<typeof chipVoiceSchema>;

const effectSchema = z.object({
  /** Highest swing of the finished sound, 0 to 1. */
  peak: z.number().positive().max(1),
  /** How many copies may overlap; the oldest fades out. */
  copies: z.int().min(1).max(8).default(2),
  /** Seconds before the same sound may start again. */
  gap: positive.default(0.03),
  voices: z.array(chipVoiceSchema).min(1),
});
export type EffectDef = z.infer<typeof effectSchema>;

const loopSchema = z.object({
  peak: z.number().positive().max(1),
  /** Seconds of one round. */
  length: positive,
  voices: z.array(chipVoiceSchema).min(1),
});
export type LoopDef = z.infer<typeof loopSchema>;

export const soundsFileSchema = z.object({
  fadeOut: positive,
  /** Below this share of the hull the alarm sounds (Survival). */
  hullAlarm: z.number().min(0).max(1),
  /** Levels while the game is paused (design spec Section 17). */
  mix: z.object({
    /** The most either bus plays at in the pause. */
    pause: z.number().min(0).max(1),
    /** Seconds a change of level takes. */
    change: positive,
    /** Seconds a slider moved in the pause is heard at its real level. */
    preview: positive,
  }),
  effects: z.record(z.enum(SOUND_IDS), effectSchema),
  loops: z.record(z.enum(LOOP_IDS), loopSchema),
});

// ---------------------------------------------------------------- music

/** Music variants: one per context (data/music.json). */
export const MUSIC_IDS = ['main', 'slow', 'level', 'endless', 'victory', 'gameOver', ...BOSS_IDS.map((b) => `boss.${b}` as const)] as const;
const musicIdSchema = z.enum(MUSIC_IDS);

const WAVES = ['sine', 'triangle', 'square', 'sawtooth', 'pulse12', 'pulse25', 'noise'] as const;

const sweepFilterSchema = z.object({
  type: z.enum(['lowpass', 'highpass', 'bandpass']),
  hz: positive,
  q: positive,
  toHz: positive.optional(),
  time: positive.optional(),
});

const instrumentSchema = z.object({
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

const partSchema = z.object({
  instrument: z.string().min(1),
  /** Space-separated tokens per bar: a note (A4, G#5), "-" holds, "." rests, "x"/"X" hits. */
  bars: z.array(z.string().min(1)).min(1),
});

const musicVariantSchema = z.object({
  bpm: z.number().min(60).max(220),
  transpose: z.int().min(-12).max(12),
  /** Layer 0 always plays; layers 1 and 2 join at higher intensity. */
  layers: z.array(z.array(z.string().min(1)).min(1)).min(1).max(3),
  instruments: z.record(z.string(), z.string()).optional(),
});

export const musicFileSchema = z.object({
  stepsPerBar: z.int().min(4),
  bars: z.int().min(1),
  /** Seconds one piece fades into the next. */
  crossfade: positive,
  /** Shares of a level at which layers 1 and 2 join. */
  buildUp: z.tuple([fraction, fraction]),
  /** Seconds the theme of one boss plays before that of the next, while several live. */
  bossTurn: positive,
  instruments: z.record(z.string(), instrumentSchema),
  parts: z.record(z.string(), partSchema),
  variants: z.record(musicIdSchema, musicVariantSchema),
});

// ---------------------------------------------------------------- types

export type EnemyTypeId = z.infer<typeof enemyTypeIdSchema>;
export type MovementId = z.infer<typeof movementIdSchema>;
export type AimLevel = z.infer<typeof aimLevelSchema>;
export type RamAttack = z.infer<typeof ramAttackSchema>;
export type BurstAttack = z.infer<typeof burstAttackSchema>;
export type BeamAttack = z.infer<typeof beamAttackSchema>;
export type EnemyDef = z.infer<typeof enemyDefSchema>;
export type BossId = z.infer<typeof bossIdSchema>;
export type RewardId = z.infer<typeof rewardIdSchema>;
export type WeightedBossAttack = z.infer<typeof weightedBossAttackSchema>;
export type BossAttackParams<K extends BossAttackId> = z.infer<(typeof p)[K]>;
export type PhaseDef = z.infer<typeof phaseSchema>;
export type BossDef = z.infer<typeof bossDefSchema>;
/** A tier as the game uses it: the data plus the levels its new type owns. */
export type TierDef = z.infer<typeof tierSchema> & { readonly levels: readonly [number, number] };
export type ProgressionFile = z.infer<typeof progressionFileSchema>;
export type ProgressionDef = Omit<ProgressionFile, 'tiers'> & { readonly tiers: readonly TierDef[] };
export type GameRules = z.infer<typeof gameFileSchema>;
export type CollectableKind = z.infer<typeof collectableKindSchema>;
export type MusicId = z.infer<typeof musicIdSchema>;
export type Wave = (typeof WAVES)[number];
export type InstrumentDef = z.infer<typeof instrumentSchema>;
export type MusicFile = z.infer<typeof musicFileSchema>;
export type SoundsFile = z.infer<typeof soundsFileSchema>;
