/**
 * Where the mark and the information bubble of the Futuristic hangar go. The
 * ships stand in the middle of the film, so the bubble keeps to the side of the
 * window that is nearer to the part, and a line joins the two. The film covers
 * its window; where the window is narrower than the film, the film moves away
 * from the bubble. In the upright layout the bubble stands below the window and
 * a pointer takes the place of the line.
 */
import { clamp } from '../core/math.ts';
import { STAGE } from './hangar-outfit.ts';

interface BubbleParts {
  readonly frame: HTMLElement;
  readonly bubble: HTMLElement;
  readonly mark: HTMLElement;
  /** The left ship arrow; the right one is its mirror image. */
  readonly arrow: HTMLElement;
  /** Optional overlay bar at the top of the frame (the tester ship bar). */
  readonly bar?: HTMLElement;
}

/** The middle of the ships in the film: a part left of it has its bubble at the left edge. */
const SHIP_MIDDLE = 500;
/** Room around the bubble. */
const MARGIN = 4;
/** The ring of the mark and a little air: the bubble must not cover this. */
const RING = 16;
/** The pointer stays off the corners of the bubble. */
const CORNER = 40;

const px = (value: number): string => `${Math.round(value).toString()}px`;

export function placeBubble({ frame, bubble, mark, arrow, bar }: BubbleParts, at: readonly [x: number, y: number, ...rest: number[]] | null): void {
  const clearBar = (): void => {
    bar?.style.removeProperty('left');
    bar?.style.removeProperty('transform');
  };
  const width = frame.clientWidth;
  const height = frame.clientHeight;
  const filmHeight = Math.max(height, (width * STAGE.height) / STAGE.width);
  const filmWidth = (filmHeight * STAGE.width) / STAGE.height;
  const slack = Math.min(0, width - filmWidth);
  const top = (height - filmHeight) / 2;
  frame.style.setProperty('--film-height', px(filmHeight));
  frame.style.setProperty('--film-top', px(top));
  if (at === null) {
    clearBar();
    frame.style.setProperty('--film-left', px(slack / 2));
    return;
  }
  const scale = filmWidth / STAGE.width;
  const below = getComputedStyle(bubble).position !== 'absolute';
  // The arrows stand halfway up the window, or on phones in its lower corners.
  const low = arrow.offsetTop > height / 2;
  const inset = low ? MARGIN : Math.max(0, arrow.offsetLeft + arrow.offsetWidth) + MARGIN;
  const floor = low ? arrow.offsetTop : height;
  const place = (onLeft: boolean): { left: number; x: number; bubbleLeft: number } => {
    const left = onLeft ? 0 : slack;
    return { left, x: left + at[0] * scale, bubbleLeft: onLeft ? inset : width - inset - bubble.offsetWidth };
  };
  /** Whether the part is in the window and beside the bubble. */
  const clear = ({ x, bubbleLeft }: { x: number; bubbleLeft: number }): boolean =>
    x > RING && x < width - RING && (x < bubbleLeft - RING || x > bubbleLeft + bubble.offsetWidth + RING);
  const near = at[0] < SHIP_MIDDLE;
  const nearer = place(near);
  const farther = place(!near);
  const { left, x, bubbleLeft } = !below && !clear(nearer) && clear(farther) ? farther : nearer;
  const y = top + at[1] * scale;
  frame.style.setProperty('--film-left', px(left));
  mark.style.setProperty('--mark-x', px(x));
  mark.style.setProperty('--mark-y', px(y));
  if (below) {
    clearBar();
    mark.style.setProperty('--line', '0px');
    bubble.style.setProperty('--pointer-x', px(clamp(x, CORNER, width - CORNER)));
    return;
  }
  let bubbleTop = clamp(y - bubble.offsetHeight / 2, MARGIN, Math.max(MARGIN, floor - bubble.offsetHeight - MARGIN));
  if (bar !== undefined && !bar.hidden && bar.offsetWidth > 0) {
    const barWidth = bar.offsetWidth;
    const barBottom = bar.offsetTop + bar.offsetHeight + MARGIN;
    const center = (width - barWidth) / 2;
    const bubbleRight = bubbleLeft + bubble.offsetWidth;
    const overlaps = (leftEdge: number): boolean => leftEdge - MARGIN < bubbleRight && leftEdge + barWidth + MARGIN > bubbleLeft;
    if (bubbleTop < barBottom && overlaps(center)) {
      const bubbleOnRight = bubbleLeft >= width - bubbleRight;
      const maxLeft = Math.max(MARGIN, width - MARGIN - barWidth);
      const barLeft = bubbleOnRight
        ? clamp(center, MARGIN, Math.max(MARGIN, bubbleLeft - MARGIN - barWidth))
        : clamp(center, Math.min(maxLeft, bubbleRight + MARGIN), maxLeft);
      bar.style.left = px(barLeft);
      bar.style.transform = 'none';
      if (overlaps(barLeft)) {
        bubbleTop = clamp(Math.max(bubbleTop, barBottom), MARGIN, Math.max(MARGIN, floor - bubble.offsetHeight - MARGIN));
      }
    } else {
      clearBar();
    }
  } else {
    clearBar();
  }
  bubble.style.setProperty('--bubble-x', px(frame.offsetLeft + frame.clientLeft + bubbleLeft));
  bubble.style.setProperty('--bubble-y', px(frame.offsetTop + frame.clientTop + bubbleTop));
  // The line runs from the mark to the middle of the bubble, which covers its end.
  const across = bubbleLeft + bubble.offsetWidth / 2 - x;
  const down = bubbleTop + bubble.offsetHeight / 2 - y;
  mark.style.setProperty('--line', px(Math.hypot(across, down)));
  mark.style.setProperty('--turn', `${Math.atan2(down, across).toFixed(3)}rad`);
}
