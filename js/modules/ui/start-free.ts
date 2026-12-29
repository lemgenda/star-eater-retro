/**
 * Waits until the start screen is alone on show, so that windows which open by
 * themselves (Santa's invitation, a survey) come one after the other. False when
 * the start screen closed meanwhile, because a run began.
 */
export async function startFree(intro: HTMLDialogElement): Promise<boolean> {
  while (intro.open) {
    const other = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].find((dialog) => dialog !== intro);
    if (other === undefined) return true;
    await new Promise<void>((resolve) => {
      other.addEventListener('close', () => {
        resolve();
      }, { once: true });
    });
  }
  return false;
}
