/**
 * Where the mark and the information bubble of the Futuristic hangar go. The
 * film covers its window; where the window is narrower than the film, the film
 * moves sideways so that the part and its bubble both have room. In the upright
 * layout the bubble stands below the window and only its pointer moves.
 */
import { FILM } from './hangar-ships.ts';

interface BubbleParts {
  readonly frame: HTMLElement;
  readonly bubble: HTMLElement;
  readonly mark: HTMLElement;
}

/** Room between the mark and the edge of the window it moves to, and between the mark and the bubble. */
const EDGE = 60;
const GAP = 24;
/** The pointer stays off the corners of the bubble. */
const CORNER = 40;

const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
const px = (value: number): string => `${Math.round(value).toString()}px`;

export function placeBubble({ frame, bubble, mark }: BubbleParts, at: readonly [x: number, y: number, ...rest: number[]] | null): void {
  const width = frame.clientWidth;
  const height = frame.clientHeight;
  const filmHeight = Math.max(height, (width * FILM.height) / FILM.width);
  const filmWidth = (filmHeight * FILM.width) / FILM.height;
  const slack = Math.min(0, width - filmWidth);
  const top = (height - filmHeight) / 2;
  frame.style.setProperty('--film-height', px(filmHeight));
  frame.style.setProperty('--film-top', px(top));
  if (at === null) {
    frame.style.setProperty('--film-left', px(slack / 2));
    return;
  }
  const scale = filmWidth / FILM.width;
  // A part on the left half has its bubble on the right, and the other way round.
  const right = at[0] < FILM.width / 2;
  const left = clamp((right ? EDGE : width - EDGE) - at[0] * scale, slack, 0);
  frame.style.setProperty('--film-left', px(left));
  const x = left + at[0] * scale;
  const y = top + at[1] * scale;
  mark.style.setProperty('--mark-x', px(x));
  mark.style.setProperty('--mark-y', px(y));
  if (getComputedStyle(bubble).position !== 'absolute') {
    bubble.style.setProperty('--pointer-x', px(clamp(x, CORNER, width - CORNER)));
    return;
  }
  bubble.dataset['side'] = right ? 'right' : 'left';
  const foot = Number.parseFloat(getComputedStyle(bubble).getPropertyValue('--foot')) || 0;
  const bubbleLeft = clamp(right ? x + GAP : x - GAP - bubble.offsetWidth, 0, Math.max(0, width - bubble.offsetWidth));
  const bubbleTop = clamp(y - bubble.offsetHeight / 2, 0, Math.max(0, height - bubble.offsetHeight - foot));
  bubble.style.setProperty('--bubble-x', px(frame.offsetLeft + bubbleLeft));
  bubble.style.setProperty('--bubble-y', px(frame.offsetTop + bubbleTop));
  bubble.style.setProperty('--pointer-y', px(clamp(y - bubbleTop, CORNER, Math.max(CORNER, bubble.offsetHeight - CORNER))));
}
