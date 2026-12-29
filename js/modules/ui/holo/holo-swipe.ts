/**
 * A finger that wipes sideways over a window of the holoscreen turns its page:
 * first the cards or the list on show, at their end the next tab.
 */
import { HoloCards } from './holo-cards.ts';
import type { HoloPager } from './holo-pager.ts';
import { onWipe, type Way } from './wipe.ts';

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
  onWipe(dialog, (by) => {
    if (!cards.turn(by) && !pagers.some((pager) => pager.shown && pager.turn(by))) {
      const tab = tabBeside(dialog, by);
      if (tab === undefined) return;
      tab.click();
    }
    slide(dialog, by);
  });
}

/** Cards and wipes for every window of the holoscreen. */
export function wireCards(pagers: readonly HoloPager[], root: ParentNode = document): void {
  for (const dialog of root.querySelectorAll<HTMLDialogElement>('dialog.holo')) connect(dialog, new HoloCards(dialog), pagers.filter((pager) => pager.isIn(dialog)));
}
