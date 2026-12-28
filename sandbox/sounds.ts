/**
 * The listening page of the sandbox: every sound of the game, played by the
 * players of the game, beside the recording it replaces.
 */
import { NO_LOOPS } from '../js/modules/audio/ship-loops.ts';
import { EffectPlayer } from '../js/modules/audio/sfx/effect-player.ts';
import { LoopPlayer } from '../js/modules/audio/sfx/loop-player.ts';
import { gameSounds, SoundLibrary } from '../js/modules/audio/sfx/sound-library.ts';
import type { LoopId, SoundId } from '../js/modules/config/schemas.ts';
import { detach } from '../js/modules/core/detach.ts';
import { byId } from '../js/modules/ui/dom.ts';
import { isLoop, soundGroups, type SoundEntry } from './sound-names.ts';

/** The recordings of before v0.102.0, until the owner has heard their successors (plan 5.1, step 6). */
const OLD: Readonly<Partial<Record<SoundId | LoopId, string>>> = {
  engine: 'player-thrust',
  'player-collect-star': 'collectable-gold-star',
  'collectable-freeze': 'collectable-green-star',
  'player-powerup': 'collectable-blue-star',
  'collectable-purple': 'collectable-purple-star',
  'collectable-life': 'collectable-life',
  'collectable-bomb': 'collectable-bomb',
  'boss-hit': 'boss-hit',
  'player-hit': 'player-hit',
  'player-die': 'player-die',
  'enemy-shoot': 'enemy-shoot',
  'enemy-laser': 'enemy-laser',
  'enemy-die': 'enemy-die',
  'enemy-frozen': 'enemy-frozen',
  'power-up-shield': 'power-up-shield',
  'power-up-ion-pulse': 'power-up-ion-pulse',
  'power-up-radar': 'power-up-radar',
  'boss-intro': 'boss-intro',
  'attack.laserGrid': 'boss-laser-fire',
  'attack.meteorSpread': 'boss-meteor',
  'attack.skullBarrage': 'boss-spread-fire',
  'attack.summon': 'boss-spawn-release',
  'boss-explode': 'boss-die',
  'ui-game-over': 'ui-game-over',
  'ui-click': 'ui-click',
};
const FILES: Readonly<Record<string, string>> = import.meta.glob('../assets/audio/design/*.mp3', { query: '?url', import: 'default', eager: true });

const volume = byId('sounds-volume', HTMLInputElement);
const recording = new Audio();
const marked = new Set<string>();
const loops = new Map<LoopId, HTMLButtonElement>();

class Player {
  readonly #ctx = new AudioContext();
  readonly #out = this.#ctx.createGain();
  readonly #library = new SoundLibrary(this.#ctx, gameSounds());
  readonly #effects = new EffectPlayer(this.#ctx, this.#out, this.#library, gameSounds());
  readonly #loops = new LoopPlayer(this.#ctx, this.#out, this.#library);

  constructor() {
    this.#out.connect(this.#ctx.destination);
    this.level();
  }

  level(): void {
    this.#out.gain.value = Number(volume.value) / 100;
  }

  play(id: SoundId): void {
    this.#effects.play(id);
  }

  loops(): void {
    this.#loops.set({ ...NO_LOOPS, ...Object.fromEntries([...loops].map(([id, button]) => [id, button.getAttribute('aria-pressed') === 'true' ? 1 : 0])) });
  }
}

/** Made on the first press, or the browser would keep it silent. */
let player: Player | null = null;
const sound = (): Player => (player ??= new Player());

function playOld(file: string): void {
  const url = FILES[`../assets/audio/design/${file}.mp3`];
  if (url === undefined) throw new Error(`No recording ${file}`);
  recording.src = url;
  recording.volume = Number(volume.value) / 100;
  detach(recording.play(), 'sounds.recordingRejected');
}

function pressButton(text: string, label: string, press: (button: HTMLButtonElement) => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  if (label !== text) button.setAttribute('aria-label', label);
  button.addEventListener('click', () => {
    press(button);
  });
  return button;
}

function row({ id, name }: SoundEntry): HTMLLIElement {
  const item = document.createElement('li');
  const play = pressButton(name, name, (button) => {
    if (isLoop(id)) {
      button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
      sound().loops();
    } else {
      sound().play(id);
    }
  });
  play.className = 'sounds-name';
  play.dataset['sound'] = id;
  if (isLoop(id)) {
    play.setAttribute('aria-pressed', 'false');
    loops.set(id, play);
  }
  item.append(play);
  const old = OLD[id];
  if (old !== undefined) {
    item.append(pressButton('Old', `Old: ${name}`, () => {
      playOld(old);
    }));
  }
  const label = document.createElement('label');
  const tick = document.createElement('input');
  tick.type = 'checkbox';
  tick.setAttribute('aria-label', `Change: ${name}`);
  tick.addEventListener('change', () => {
    if (tick.checked) marked.add(`${name} (${id}):`);
    else marked.delete(`${name} (${id}):`);
    byId('sounds-wishes', HTMLTextAreaElement).value = [...marked].join('\n');
  });
  label.append(tick, 'Change');
  item.append(label);
  return item;
}

byId('sounds-groups', HTMLElement).append(...soundGroups().map(({ title, sounds }, i) => {
  const section = document.createElement('section');
  const heading = document.createElement('h2');
  heading.id = `sounds-group-${String(i)}`;
  heading.textContent = title;
  section.setAttribute('aria-labelledby', heading.id);
  const list = document.createElement('ul');
  list.className = 'sounds-list';
  list.append(...sounds.map(row));
  section.append(heading, list);
  return section;
}));
volume.addEventListener('input', () => {
  player?.level();
});
byId('sounds-stop', HTMLButtonElement).addEventListener('click', () => {
  recording.pause();
  for (const button of loops.values()) button.setAttribute('aria-pressed', 'false');
  player?.loops();
});
