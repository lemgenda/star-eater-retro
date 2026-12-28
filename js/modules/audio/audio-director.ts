/**
 * The one audio event map: domain events to sounds and music (design spec
 * Section 17). Each sound keeps one meaning in every style; a style may
 * only swap how it sounds (Retro plays the synth patches, Stage 9).
 */
import type { BossAttackId, CollectableKind } from '../config/schemas.ts';
import type { EventBus } from '../core/event-bus.ts';
import type { GameEvents, PowerUpId } from '../world/events.ts';
import type { PowerStatus } from '../world/types.ts';
import type { AudioPort } from './audio-port.ts';
import type { MusicId, SoundId } from '../config/schemas.ts';

const BOSS_ATTACK_SOUND: Readonly<Partial<Record<BossAttackId, SoundId>>> = {
  meteorSpread: 'boss-meteor',
  bigMeteor: 'boss-meteor',
  orbitalStrike: 'boss-laser-charge',
  rotatingLasers: 'boss-laser-charge',
  cosmicRay: 'boss-laser-charge',
  voidBlast: 'boss-laser-charge',
  blackHole: 'boss-laser-charge',
  laserGrid: 'boss-laser-fire',
  reaperSweep: 'boss-laser-fire',
  tentacleWhip: 'boss-laser-fire',
  skullBarrage: 'boss-spread-fire',
  deathSpiral: 'boss-spread-fire',
  missileBarrage: 'boss-spread-fire',
  toxicClouds: 'boss-toxic-release',
  acidRain: 'boss-toxic-release',
  summon: 'boss-summon',
};

const COLLECT_SOUND: Readonly<Record<CollectableKind, SoundId>> = {
  goldStar: 'player-collect-star',
  greenStar: 'collectable-freeze',
  blueStar: 'player-powerup',
  purpleStar: 'collectable-purple',
  redRocket: 'collectable-life',
  azureBomb: 'collectable-bomb',
  starBlaster: 'player-powerup',
  bullet: 'player-collect-star',
  ammoStorage: 'collectable-life',
  bulletPack: 'player-collect-star',
  weldingSet: 'collectable-life',
  hullPlate: 'player-powerup',
  shieldUpgrade: 'player-powerup',
  batteryPack: 'player-collect-star',
  batteryBank: 'collectable-life',
  saveToken: 'player-powerup',
  loadToken: 'player-powerup',
  pilotToken: 'player-powerup',
  structuralElement: 'player-powerup',
  armourPlate: 'player-powerup',
  shieldGenerator: 'player-powerup',
  engineParts: 'player-powerup',
  starEnergy: 'collectable-life',
  alienLaser: 'player-powerup',
  present: 'player-collect-star',
  nickToken: 'player-powerup',
};

/** A combo chime plays each time the combo reaches a multiple of this. */
const COMBO_STEP = 5;

export interface AudioCues {
  /** First Endless level; level intros from here on play the Endless theme. */
  readonly endlessStartLevel: number;
  /** Kinds that chime as they appear (`collectables.rareCue`). */
  readonly rareCue: readonly CollectableKind[];
}

/** Played from Game Over until the run continues or returns to the title. */
const GAME_OVER_THEME: MusicId = 'gameOver';

export function connectAudio(events: EventBus<GameEvents>, audio: AudioPort, music: AudioCues): () => void {
  let level = 1;
  /** Several bosses arrive together: the first one named opens. */
  let bossMusic = false;
  const power = new Map<PowerUpId, PowerStatus | 'passive'>();
  const theme = (): void => {
    audio.playMusic(level >= music.endlessStartLevel ? 'endless' : 'level');
  };
  const offs = [
    events.on('collectable:collected', (e) => {
      const rate = e.kind === 'goldStar' ? 1 + Math.min(e.combo, 10) * 0.03 : 1;
      audio.play(COLLECT_SOUND[e.kind], { rate });
    }),
    events.on('collectable:spawned', (e) => {
      if (music.rareCue.includes(e.kind)) audio.play('collectable-rare');
    }),
    events.on('collectable:expired', () => {
      audio.play('collectable-expire', { volume: 0.6 });
    }),
    events.on('combo:changed', (e) => {
      if (e.combo > 0 && e.combo % COMBO_STEP === 0) audio.play('combo-up');
    }),
    events.on('freeze:started', () => {
      audio.play('enemy-frozen', { volume: 0.8 });
    }),
    events.on('player:hit', () => {
      audio.play('player-hit');
    }),
    events.on('player:absorbed', () => {
      audio.play('shield-block');
    }),
    // Endless hits: a block while the shield holds, a hit once the hull takes it.
    // Beams and hazards burn every tick, so they stay silent here.
    events.on('player:damaged', (e) => {
      if (e.source === 'beam' || e.source === 'hazard') return;
      audio.play(e.shield > 0 ? 'shield-block' : 'player-hit', { volume: 0.8 });
    }),
    events.on('scrap:collected', () => {
      audio.play('scrap-pickup', { volume: 0.5 });
    }),
    events.on('collectable:refused', () => {
      audio.play('collectable-refused', { volume: 0.6 });
    }),
    events.on('player:died', () => {
      audio.play('player-die');
    }),
    events.on('enemy:spawning', () => {
      audio.play('enemy-spawn', { volume: 0.6 });
    }),
    events.on('enemy:attackStarted', (e) => {
      const sound: Record<typeof e.kind, SoundId> = { ram: 'enemy-ram', burst: 'enemy-shoot', beam: 'enemy-laser' };
      audio.play(sound[e.kind], { volume: e.kind === 'ram' ? 0.7 : 1 });
    }),
    events.on('mastery:badge', () => {
      audio.play('mastery-badge');
    }),
    events.on('weapon:fired', (e) => {
      audio.play(e.weapon === 'noseBeam' ? 'player-beam' : 'player-blaster', { volume: 0.6 });
    }),
    events.on('beam:changed', (e) => {
      if (e.overheated) audio.play('beam-locked', { volume: 0.7 });
      else if (e.status === 'ready') audio.play('power-up-ready', { volume: 0.4 });
    }),
    events.on('shot:deflected', () => {
      audio.play('shield-block', { volume: 0.35, rate: 1.8 });
    }),
    events.on('enemy:killed', () => {
      audio.play('enemy-die');
    }),
    events.on('powerup:changed', (e) => {
      const before = power.get(e.id);
      power.set(e.id, e.status);
      if (e.id === 'shield' && e.status === 'active') audio.play('power-up-shield');
      if (e.id === 'shield' && before === 'active' && e.status !== 'active') audio.play('shield-down', { volume: 0.7 });
      if (e.id === 'starPower' && before === 'active' && e.status === 'ready') audio.play('star-power-end');
      if (before === 'cooldown' && e.status === 'ready') audio.play('power-up-ready');
    }),
    events.on('powerup:unlocked', () => {
      audio.play('ui-unlock');
    }),
    // The secondary pulse is the same event, so the same sound, higher and softer.
    events.on('ion:fired', (e) => {
      audio.play('power-up-ion-pulse', e.secondary ? { rate: 1.4, volume: 0.6 } : {});
    }),
    events.on('radar:ping', () => {
      audio.play('power-up-radar', { volume: 0.7 });
    }),
    events.on('boss:intro', (e) => {
      audio.play('boss-intro');
      if (bossMusic) return;
      bossMusic = true;
      audio.playMusic(`boss.${e.boss}`);
    }),
    events.on('boss:damaged', () => {
      audio.play('boss-hit');
    }),
    events.on('boss:attack', (e) => {
      const sound = BOSS_ATTACK_SOUND[e.attack];
      if (sound !== undefined) audio.play(sound);
    }),
    events.on('warp:countdown', () => {
      audio.play('boss-warp');
    }),
    events.on('boss:phase', (e) => {
      if (e.phase > 1) audio.play('boss-phase');
    }),
    events.on('boss:vulnerable', () => {
      audio.play('boss-vulnerable');
    }),
    events.on('boss:defeated', (e) => {
      audio.play('boss-explode');
      if (e.last) theme();
    }),
    events.on('checkpoint:reached', () => {
      audio.play('ui-checkpoint');
    }),
    events.on('level:cleared', () => {
      audio.play('ui-level-up');
    }),
    events.on('game:over', () => {
      audio.play('ui-game-over');
      // Gloomy theme while the death dialog is open; a continue starts the
      // checkpoint level (its intro restores the theme), quitting the menu.
      audio.playMusic(GAME_OVER_THEME);
    }),
    events.on('game:victory', () => {
      audio.playMusic('victory');
    }),
    events.on('flow:phase', (e) => {
      level = e.level;
      // Follows the arrivals of a level, so the next ones open again.
      bossMusic = false;
      if (e.phase === 'intro') theme();
    }),
  ];
  return () => {
    for (const off of offs) off();
  };
}
