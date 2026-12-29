/**
 * A finger that wipes sideways over a window of the holoscreen turns its page:
 * first the cards or the list on show, at their end the next tab.
 */
import { HoloCards } from './holo-cards.ts';
import type { HoloPager } from './holo-pager.ts';

/** A wipe goes at least this far, in pixels, and twice as far sideways as up or down. */
const REACH = 50;
const SLOPE = 2;
/** What a finger moves or marks itself. */
const OWN = 'input:not([type="checkbox"], [type="radio"]), textarea, select';

export type Way = 1 | -1;

/** To the next page (1), the one before (-1), or no wipe. */
export function wipe(dx: number, dy: number): Way | null {
  if (Math.abs(dx) < REACH || Math.abs(dx) < SLOPE * Math.abs(dy)) return null;
  return dx < 0 ? 1 : -1;
}

/** The tab beside the one on show; a step inside a tab has none. */
function tabBeside(dialog: HTMLElement, by: Way): HTMLElement | undefined {
  if (dialog.querySelector('.holo-page:not([hidden])')?.getAttribute('role') !== 'tabpanel') return undefined;
  const tabs = [...dialog.querySelectorAll<HTMLElement>('[role="tab"]')].filter((tab) => !tab.hidden);
  return tabs[tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true') + by];
}

/** The page comes in from the side the finger went to; not for players who want no motion. */
function slide(dialog: HTMLElement, by: Way): void {
  const { ownerDocument: { body } } = dialog;
  if (body.classList.contains('reduced-motion')) return;
  dialog.querySelector('.holo-page:not([hidden]) .holo-body')?.animate([{ translate: `${String(by * 40)}px`, opacity: 0.3 }, { translate: '0', opacity: 1 }], { duration: 160, easing: 'ease-out' });
}

function connect(dialog: HTMLDialogElement, cards: HoloCards, pagers: readonly HoloPager[]): void {
  let from: Touch | null = null;
  dialog.addEventListener('touchstart', ({ target, touches }) => {
    const own = target instanceof Element && target.closest(OWN) !== null;
    from = touches.length === 1 && !own ? touches[0] ?? null : null;
  }, { passive: true });
  dialog.addEventListener('touchend', ({ changedTouches }) => {
    const [to] = changedTouches;
    if (from === null || to === undefined) return;
    const by = wipe(to.clientX - from.clientX, to.clientY - from.clientY);
    from = null;
    if (by === null) return;
    if (!cards.turn(by) && !pagers.some((pager) => pager.shown && pager.turn(by))) {
      const tab = tabBeside(dialog, by);
      if (tab === undefined) return;
      tab.click();
    }
    slide(dialog, by);
  }, { passive: true });
}

/** Cards and wipes for every window of the holoscreen. */
export function wireCards(pagers: readonly HoloPager[], root: ParentNode = document): void {
  for (const dialog of root.querySelectorAll<HTMLDialogElement>('dialog.holo')) connect(dialog, new HoloCards(dialog), pagers.filter((pager) => pager.isIn(dialog)));
}
