/**
 * The start screen as a question: which run? It has no close button. A browser
 * may still close a dialog on a second Escape, so an empty answer asks again.
 */

/** `ask` shows the start screen and resolves with its return value, empty when it was closed. */
export async function chooseRun(ask: () => Promise<string>): Promise<string> {
  let choice = await ask();
  while (choice === '') choice = await ask();
  return choice;
}
