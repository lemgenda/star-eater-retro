/** Maps domain events to sounds and music (design spec Section 17). */
import type { BossAttackId } from '../config/schemas.ts';
import type { EventBus } from '../core/event-bus.ts';
import type { GameEvents } from '../world/events.ts';
import type { AudioPort, SoundId } from './audio-port.ts';

const BOSS_ATTACK_SOUND: Readonly<Partial<Record<BossAttackId, SoundId>>> = {
  meteorSpread: 'boss-meteor',
  bigMeteor: 'boss-meteor',
  orbitalStrike: 'boss-laser-charge',
  rotatingLasers: 'boss-laser-charge',
  cosmicRay: 'boss-laser-charge',
  laserGrid: 'boss-laser-fire',
  reaperSweep: 'boss-laser-fire',
  skullBarrage: 'boss-spread-fire',
  deathSpiral: 'boss-spread-fire',
  missileBarrage: 'boss-spread-fire',
  toxicClouds: 'boss-toxic-release',
  acidRain: 'boss-toxic-release',
  voidBlast: 'boss-laser-charge',
};

export interface MusicContext {
  /** First Endless level; level intros from here on play the Endless theme. */
  readonly endlessStartLevel: number;
}

export function connectAudio(events: EventBus<GameEvents>, audio: AudioPort, music: MusicContext): () => void {
  const offs = [
    events.on('collectable:collected', (e) => {
      const sound: Record<typeof e.kind, SoundId> = {
        goldStar: 'player-collect-star',
        greenStar: 'collectable-freeze',
        blueStar: 'player-powerup',
        purpleStar: 'collectable-purple',
        redRocket: 'collectable-life',
        azureBomb: 'boss-hit',
      };
      audio.play(sound[e.kind], { rate: 1 + Math.min(e.combo, 10) * 0.05 });
    }),
    events.on('player:hit', () => {
      audio.play('player-hit');
    }),
    events.on('player:died', () => {
      audio.play('player-die');
    }),
    events.on('enemy:spawning', () => {
      audio.play('enemy-spawn', { volume: 0.6 });
    }),
    events.on('enemy:attackStarted', (e) => {
      if (e.kind === 'burst') audio.play('enemy-shoot');
      if (e.kind === 'beam') audio.play('enemy-laser');
    }),
    events.on('enemy:killed', () => {
      audio.play('enemy-die');
    }),
    events.on('powerup:changed', (e) => {
      if (e.id === 'shield' && e.status === 'active') audio.play('power-up-shield');
    }),
    events.on('ion:fired', () => {
      audio.play('power-up-ion-pulse');
    }),
    events.on('radar:ping', () => {
      audio.play('power-up-radar');
    }),
    events.on('boss:intro', (e) => {
      audio.play('boss-intro');
      audio.playMusic(`boss.${e.boss}`);
      audio.setMusicIntensity(0);
    }),
    events.on('boss:attack', (e) => {
      const sound = BOSS_ATTACK_SOUND[e.attack];
      if (sound !== undefined) audio.play(sound);
    }),
    events.on('boss:phase', (e) => {
      audio.play('boss-hit');
      audio.setMusicIntensity(e.phase - 1);
    }),
    events.on('boss:defeated', () => {
      audio.play('boss-explode');
    }),
    events.on('level:cleared', () => {
      audio.play('ui-level-up');
    }),
    events.on('game:over', () => {
      audio.play('ui-game-over');
      audio.playMusic(null);
    }),
    events.on('game:victory', () => {
      audio.playMusic('victory');
    }),
    events.on('flow:phase', (e) => {
      if (e.phase === 'intro') audio.playMusic(e.level >= music.endlessStartLevel ? 'endless' : 'level');
    }),
  ];
  return () => {
    for (const off of offs) off();
  };
}
