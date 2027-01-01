/**
 * The one audio event map: domain events to sounds and music (design spec
 * Section 17). Each sound keeps one meaning, in every style.
 */
import type { CollectableKind } from '../config/schemas.ts';
import type { EventBus } from '../core/event-bus.ts';
import type { GameEvents, PowerUpId } from '../world/events.ts';
import type { PowerStatus } from '../world/types.ts';
import type { AudioPort } from './audio-port.ts';
import type { MusicId, SoundId } from '../config/schemas.ts';

const COLLECT_SOUND: Readonly<Record<CollectableKind, SoundId>> = {
  goldStar: 'player-collect-star',
  greenStar: 'collectable-freeze',
  blueStar: 'player-powerup',
  purpleStar: 'collectable-purple',
  redRocket: 'collectable-life',
  santaLife: 'collectable-life',
  azureBomb: 'collectable-bomb',
  starBlaster: 'weapon-unlocked',
  bullet: 'ammo-pickup',
  ammoStorage: 'capacity-up',
  bulletPack: 'ammo-pickup',
  weldingSet: 'part-pickup',
  hullPlate: 'part-pickup',
  shieldUpgrade: 'part-pickup',
  batteryPack: 'energy-pickup',
  batteryBank: 'capacity-up',
  saveToken: 'token-pickup',
  loadToken: 'token-pickup',
  pilotToken: 'token-pickup',
  structuralElement: 'part-pickup',
  armourPlate: 'part-pickup',
  shieldGenerator: 'part-pickup',
  engineParts: 'part-pickup',
  starEnergy: 'energy-pickup',
  alienLaser: 'weapon-unlocked',
  present: 'player-collect-star',
  nickToken: 'token-pickup',
  berserkerSupport: 'weapon-unlocked',
  sentinelSupport: 'weapon-unlocked',
  pirateSupport: 'weapon-unlocked',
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
    // Beams and hazards burn every tick: a sizzle that may repeat (`gap`).
    events.on('player:damaged', (e) => {
      if (e.source === 'beam' || e.source === 'hazard') audio.play('player-burn');
      else audio.play(e.shield > 0 ? 'shield-block' : 'player-hit', { volume: 0.8 });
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
    // A hit on a boss has its own sound (boss:damaged).
    events.on('shot:hit', (e) => {
      if (e.target !== 'boss') audio.play('shot-hit');
    }),
    events.on('enemy:killed', (e) => {
      audio.play(e.type.startsWith('destroyer.') ? 'enemy-die-big' : 'enemy-die');
    }),
    events.on('wingman:fired', () => {
      audio.play('player-blaster', { volume: 0.25, rate: 1.25 });
    }),
    events.on('wingman:pulse', () => {
      audio.play('power-up-ion-pulse', { volume: 0.45, rate: 1.2 });
    }),
    events.on('wingman:destroyed', () => {
      audio.play('shield-down', { rate: 0.8 });
    }),
    events.on('wingmen:left', () => {
      audio.play('star-power-end', { volume: 0.5 });
    }),
    events.on('component:raised', () => {
      audio.play('part-raised');
    }),
    events.on('wave:started', () => {
      audio.play('wave-start');
    }),
    events.on('reinforcements:called', () => {
      audio.play('boss-critical');
    }),
    events.on('wave:cleared', () => {
      audio.play('wave-cleared');
    }),
    events.on('perk:offered', () => {
      audio.play('perk-offer');
    }),
    events.on('perk:chosen', () => {
      audio.play('perk-chosen');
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
    events.on('boss:targeted', () => {
      audio.play('power-up-radar', { volume: 0.5 });
    }),
    events.on('boss:damaged', () => {
      audio.play('boss-hit');
    }),
    events.on('boss:attack', (e) => {
      audio.play(`attack.${e.attack}`);
    }),
    events.on('danger:struck', (e) => {
      audio.play(`strike.${e.kind}`);
    }),
    events.on('boss:critical', () => {
      audio.play('boss-critical');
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
