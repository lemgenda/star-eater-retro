/** The arena and HUD of the game's own page, for the pages of the sandbox. */
import { byId, make } from '../js/modules/ui/dom.ts';
import { syncHudIcons } from '../js/modules/ui/modern-hud-icons.ts';
import page from '../index.html?raw';

/** A new copy, not in the page yet. */
export function gameMarkup(): HTMLElement {
  const source = new DOMParser().parseFromString(page, 'text/html');
  const game = byId('game', HTMLElement, source);
  // The addresses in the markup count from the game's page. Give the icons the bundled ones before
  // they load; one that Retro does not have (it draws its own) waits for the next style.
  syncHudIcons(game, 'retro');
  for (const image of game.querySelectorAll('img[src^="assets/"]')) image.removeAttribute('src');
  // The page of the sandbox has its own `main`.
  const box = make('div', undefined, game.className);
  box.id = game.id;
  box.append(...game.childNodes);
  return box;
}
