/**
 * The sounds of buttons, tabs, switches, sliders and windows: one listener
 * for the whole page, so a new button is never silent. What a button does may
 * add a sound of its own.
 */
import type { SoundId } from '../config/schemas.ts';
import type { AudioPort } from './audio-port.ts';

const PRESSABLE = 'button, a[href], [role="tab"], select, summary, input[type="checkbox"], input[type="radio"], input[type="range"], input[type="color"]';
/** The buttons that fly the ship have the sounds of the ship. */
const FLIGHT = '#touch-controls';
/** In the hangar buttons are latches. */
const LATCH = '#dlg-hangar';

const pressable = (target: EventTarget | null): Element | null => {
  const element = target instanceof Element ? target.closest(PRESSABLE) : null;
  if (element?.closest(FLIGHT) !== null) return null;
  return element.matches(':disabled, [aria-disabled="true"]') ? null : element;
};

function pressSound(element: Element): SoundId | null {
  if (element.matches('[role="tab"]')) return 'ui-tab';
  // These answer when their value changes.
  if (element.matches('input, select')) return null;
  return element.closest(LATCH) === null ? 'ui-click' : 'ui-metal-click';
}

export function connectUiSounds(audio: Pick<AudioPort, 'play'>, root: Document = document): () => void {
  const stop = new AbortController();
  const options = { capture: true, passive: true, signal: stop.signal };
  let under: Element | null = null;
  root.addEventListener('click', (event) => {
    const element = pressable(event.target);
    const sound = element === null ? null : pressSound(element);
    if (sound !== null) audio.play(sound);
  }, options);
  root.addEventListener('change', (event) => {
    const element = pressable(event.target);
    if (element?.matches('select, input:not([type="range"])') === true) audio.play('ui-switch');
  }, options);
  root.addEventListener('input', (event) => {
    if (pressable(event.target)?.matches('input[type="range"]') === true) audio.play('ui-slide');
  }, options);
  // A finger has no hover: only a mouse or a pen is heard.
  root.addEventListener('pointerover', (event) => {
    const element = event.pointerType === 'touch' ? null : pressable(event.target);
    if (element !== null && element !== under) audio.play('ui-hover');
    under = element;
  }, options);
  // Not every window opens through one controller, but every one gets this attribute.
  const windows = new MutationObserver((changes) => {
    const last = changes.filter((change) => change.target instanceof HTMLDialogElement).at(-1)?.target;
    if (last instanceof HTMLDialogElement) audio.play(last.open ? 'ui-open' : 'ui-close');
  });
  windows.observe(root, { subtree: true, attributeFilter: ['open'] });
  return () => {
    stop.abort();
    windows.disconnect();
  };
}
