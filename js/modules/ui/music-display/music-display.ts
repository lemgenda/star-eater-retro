/**
 * The music display: moving bars, the name of the piece and its tempo. It
 * stands in the settings, in the hangar and, small, in the bar above a run.
 * Only a display in sight is drawn, and one without music just once.
 */
import type { MusicSource } from '../../audio/audio-port.ts';
import { METER_BANDS } from '../../audio/music/music-meter.ts';
import type { MusicId } from '../../config/schemas.ts';
import type { VisualStyleId } from '../../../../shared/visual-styles.ts';
import { setText } from '../dom.ts';
import { t } from '../i18n.ts';
import { BarLevels } from './bar-levels.ts';
import { BAR_SKINS } from './bar-skins.ts';
import { displayState, type DisplayState } from './display-state.ts';

/** In the pause the music sinks, and so do the bars. */
const PAUSE_SCALE = 0.35;
/** Height of all bars while motion is reduced. */
const STILL_LEVEL = 0.4;
/** The small display beside a run is drawn at most this often, in ms. */
const STRIP_EVERY_MS = 30;
const LONGEST_STEP_S = 0.1;

export interface MusicDisplayOptions {
  readonly music: MusicSource;
  readonly bpm: (piece: MusicId) => number;
  readonly style: () => VisualStyleId;
  /** LemNet plays the music of Survival under its own name. */
  readonly lemnet: () => boolean;
  readonly still: () => boolean;
  /** Whether a run can be seen, and with it the small display. */
  readonly running: () => boolean;
}

class MusicDisplay {
  readonly #root: HTMLElement;
  readonly #canvas: HTMLCanvasElement;
  readonly #options: MusicDisplayOptions;
  readonly #strip: boolean;
  readonly #levels = new BarLevels(METER_BANDS);
  readonly #bands: number[] = [];
  #width = 0;
  #height = 0;
  #last = Number.NEGATIVE_INFINITY;
  /** What a picture that stands still was drawn from. */
  #drawn = '';

  constructor(root: HTMLElement, options: MusicDisplayOptions) {
    const canvas = root.querySelector('canvas');
    if (canvas === null) throw new Error('A music display has no canvas');
    this.#root = root;
    this.#canvas = canvas;
    this.#options = options;
    this.#strip = root.dataset['size'] === 'strip';
    new ResizeObserver((entries) => {
      const box = entries.at(-1)?.contentRect;
      if (box === undefined) return;
      this.#width = Math.round(box.width);
      this.#height = Math.round(box.height);
      this.#drawn = '';
    }).observe(canvas);
  }

  /** Once per frame, at `now` ms. */
  update(now: number): void {
    // Without a size it is out of sight: a closed window, another tab or style.
    if (this.#width === 0 || this.#height === 0 || (this.#strip && !this.#options.running())) return;
    if (this.#strip && now - this.#last < STRIP_EVERY_MS) return;
    const seconds = Math.min(LONGEST_STEP_S, (now - this.#last) / 1000);
    this.#last = now;
    const state = displayState(this.#options.music.status);
    const style = this.#options.style();
    this.#write(state);
    if (state.silent || this.#options.still()) {
      const picture = `${style} ${state.name}`;
      if (this.#drawn === picture) return;
      this.#drawn = picture;
      this.#levels.hold(state.silent ? 0 : STILL_LEVEL);
    } else {
      this.#drawn = '';
      this.#options.music.readBands(this.#bands);
      this.#levels.step(this.#bands, seconds, state.tone === 'quiet' ? PAUSE_SCALE : 1);
    }
    this.#draw(style, state);
  }

  #write(state: DisplayState): void {
    const [name, tempo] = this.#root.querySelectorAll<HTMLElement>('.music-label > span');
    if (this.#root.dataset['tone'] !== state.tone) this.#root.dataset['tone'] = state.tone;
    if (name !== undefined) setText(name, t(state.name === 'music.survival' && this.#options.lemnet() ? 'mode.lemnetOpen' : state.name));
    if (tempo !== undefined) setText(tempo, state.tempoOf === null ? '' : t('music.tempo', { bpm: this.#options.bpm(state.tempoOf) }));
  }

  #draw(style: VisualStyleId, { tone }: DisplayState): void {
    const g = this.#canvas.getContext('2d');
    if (g === null) return;
    const scale = Math.max(1, Math.round(window.devicePixelRatio));
    const width = this.#width * scale;
    const height = this.#height * scale;
    if (this.#canvas.width !== width) this.#canvas.width = width;
    if (this.#canvas.height !== height) this.#canvas.height = height;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.clearRect(0, 0, this.#width, this.#height);
    BAR_SKINS[style](g, { width: this.#width, height: this.#height, levels: this.#levels, tone });
  }
}

/** Every music display of the page; call the result once per frame. */
export function connectMusicDisplays(options: MusicDisplayOptions, root: ParentNode = document): (now: number) => void {
  const displays = [...root.querySelectorAll<HTMLElement>('.music-display')].map((node) => new MusicDisplay(node, options));
  return (now) => {
    for (const display of displays) display.update(now);
  };
}
