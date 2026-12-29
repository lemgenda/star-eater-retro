/**
 * The music follows the level while it is played. A level without bosses
 * builds up: layers join as its goal comes closer. Against bosses the phase
 * of a boss sets the intensity of its theme; mini bosses have no phases, so
 * the hull they have lost together does. Several bosses take turns: the next
 * theme comes in smoothly after a while, or when a boss falls.
 */
import { levelProgress } from '../endless/mission-flow.ts';
import type { BossState, World } from '../world/types.ts';
import type { AudioPort } from './audio-port.ts';
import { bossTurn, levelIntensity } from './music/score.ts';

const hullOf = (bosses: readonly BossState[]): number => bosses.reduce((sum, boss) => sum + Math.max(0, boss.hp), 0);

type Music = Pick<AudioPort, 'playMusic' | 'setMusicIntensity'>;

export class LevelMusic {
  readonly #audio: Music;
  #world: World | null = null;
  #level = 0;
  #intensity = -1;
  /** The boss whose theme plays, and since when (world time). */
  #lead: BossState | null = null;
  #since = 0;
  /** The hull of all bosses of the level at its start. */
  #hull = 0;

  constructor(audio: Music) {
    this.#audio = audio;
  }

  /** Call once a frame: tells the music only about changes. */
  follow(world: World): void {
    if (this.#isNew(world)) this.#begin(world);
    const progress = levelProgress(world);
    if (progress !== null) this.#say(levelIntensity(progress));
    else this.#bosses(world);
  }

  /** Another run or level, or the same level again after a continue. */
  #isNew(world: World): boolean {
    if (world !== this.#world || world.run.level !== this.#level) return true;
    if (world.bosses.length === 0) return false;
    // A beaten boss leaves the field, but its level goes on.
    return this.#lead === null || (!this.#lead.defeated && !world.bosses.includes(this.#lead));
  }

  #begin(world: World): void {
    this.#world = world;
    this.#level = world.run.level;
    this.#intensity = -1;
    // The opening theme comes with the arrival (audio-director.ts).
    this.#lead = world.bosses[0] ?? null;
    this.#since = world.time;
    this.#hull = world.bosses.reduce((sum, boss) => sum + boss.maxHp, 0);
  }

  #bosses(world: World): void {
    const lead = this.#lead;
    const living = world.bosses.filter((boss) => !boss.defeated);
    if (lead === null || living.length === 0) return;
    const over = world.time - this.#since >= bossTurn();
    if (lead.defeated || (over && living.length > 1)) {
      const place = world.bosses.indexOf(lead);
      const next = [...world.bosses.slice(place + 1), ...world.bosses.slice(0, place)].find((boss) => !boss.defeated);
      if (next !== undefined) this.#turn(next, world.time);
    }
    const now = this.#lead ?? lead;
    this.#say(now.skill === null ? now.phase - 1 : levelIntensity(1 - hullOf(world.bosses) / this.#hull));
  }

  #turn(boss: BossState, time: number): void {
    this.#lead = boss;
    this.#since = time;
    this.#intensity = -1;
    this.#audio.playMusic(`boss.${boss.def.id}`, 'bar');
  }

  #say(intensity: number): void {
    if (intensity === this.#intensity) return;
    this.#intensity = intensity;
    this.#audio.setMusicIntensity(intensity);
  }
}
