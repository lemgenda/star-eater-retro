/**
 * The listening page of the sandbox: every sound of the game, played by the
 * players of the game.
 */
import { NO_LOOPS } from '../js/modules/audio/ship-loops.ts';
import { EffectPlayer } from '../js/modules/audio/sfx/effect-player.ts';
import { LoopPlayer } from '../js/modules/audio/sfx/loop-player.ts';
import { gameSounds, SoundLibrary } from '../js/modules/audio/sfx/sound-library.ts';
import type { LoopId, SoundId } from '../js/modules/config/schemas.ts';
import { byId } from '../js/modules/ui/dom.ts';
import { Cards } from './cards.ts';
import { isLoop, soundGroups, type SoundEntry } from './sound-names.ts';

const volume = byId('sounds-volume', HTMLInputElement);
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
  const label = document.createElement('label');
  const tick = document.createElement('input');
  tick.type = 'checkbox';
  tick.className = 'sb-tick';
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
  section.className = 'sb-group';
  const heading = document.createElement('h2');
  heading.id = `sounds-group-${String(i)}`;
  heading.textContent = title;
  section.setAttribute('aria-labelledby', heading.id);
  const list = document.createElement('ul');
  list.className = 'sounds-list';
  list.dataset['rows'] = '';
  list.append(...sounds.map(row));
  section.append(heading, list);
  return section;
}));
volume.addEventListener('input', () => {
  byId('sounds-volume-now', HTMLOutputElement).textContent = `${volume.value} %`;
  player?.level();
});
byId('sounds-stop', HTMLButtonElement).addEventListener('click', () => {
  for (const button of loops.values()) button.setAttribute('aria-pressed', 'false');
  player?.loops();
});
new Cards(byId('sounds-cards', HTMLElement));
