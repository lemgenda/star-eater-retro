/** The pages of the sandbox and their parts, as the round menu offers them (English only, like all staff tools). */
import type { MenuIcon } from './menu-icons.ts';

export interface MenuPart {
  /** Its address on the page (`#id`), and the `data-part` of what it shows. */
  readonly id: string;
  /** Its name in the ring. */
  readonly name: string;
  /** Its name over the panel, when that one is longer. */
  readonly title?: string;
  readonly icon: MenuIcon;
}

export interface MenuPage {
  readonly id: string;
  readonly name: string;
  readonly href: string;
  readonly icon: MenuIcon;
  readonly parts: readonly MenuPart[];
}

/** In the order of the ring: up, right, down, left. */
export const MENU_PAGES = [
  {
    id: 'ship', name: 'Ship', href: './starship-sandbox.html', icon: 'ship',
    parts: [
      { id: 'ship', name: 'Ship', icon: 'player' },
      { id: 'upgrades', name: 'Upgrades', icon: 'power' },
      { id: 'flight', name: 'Flight', icon: 'rocket' },
      { id: 'parts', name: 'Parts', icon: 'gear' },
      { id: 'test', name: 'Test', icon: 'aim' },
      { id: 'save', name: 'Save', icon: 'save' },
    ],
  },
  {
    id: 'bosses', name: 'Bosses and enemies', href: './showroom.html', icon: 'bosses',
    parts: [
      { id: 'who', name: 'On show', icon: 'skull' },
      { id: 'ship', name: 'Ship and time', title: 'Your ship and time', icon: 'player' },
      { id: 'numbers', name: 'Numbers', title: 'Its numbers', icon: 'list' },
    ],
  },
  {
    id: 'difficulty', name: 'Survival difficulty', href: './difficulty.html', icon: 'survival',
    parts: [
      { id: 'strength', name: 'Strength', title: 'Strength of a level', icon: 'bars' },
      { id: 'score', name: 'Player score', title: 'Score of the player', icon: 'star' },
      { id: 'bosses', name: 'Bosses', title: 'Bosses and escorts', icon: 'bosses' },
      { id: 'backup', name: 'Backup', title: 'Reinforcements', icon: 'team' },
      { id: 'threat', name: 'Threat', title: 'Threat of the enemies', icon: 'swords' },
      { id: 'chart', name: 'Chart', title: 'How hard the levels get', icon: 'chart' },
      { id: 'simulate', name: 'Simulate', title: 'Simulate the next five levels', icon: 'loop' },
      { id: 'enemies', name: 'Enemies', title: 'Enemies by threat', icon: 'mech' },
      { id: 'versions', name: 'Versions', title: 'Published versions', icon: 'layers' },
      { id: 'copy', name: 'Copy', title: 'Copy and import', icon: 'copy' },
    ],
  },
  {
    id: 'sounds', name: 'Sounds', href: './sounds.html', icon: 'sound',
    parts: [
      { id: 'loops', name: 'Going on', title: 'Sounds that go on', icon: 'loop' },
      { id: 'weapons', name: 'Weapons', title: 'Weapons and hits', icon: 'gun' },
      { id: 'powers', name: 'Powers', icon: 'power' },
      { id: 'items', name: 'Items', title: 'Collectables', icon: 'gift' },
      { id: 'enemies', name: 'Enemies', icon: 'waves' },
      { id: 'bosses', name: 'Bosses', icon: 'bosses' },
      { id: 'run', name: 'The run', title: 'Course of a run', icon: 'flag' },
      { id: 'buttons', name: 'Buttons', title: 'Buttons and windows', icon: 'cog' },
      { id: 'warnings', name: 'Warnings', title: 'Boss attacks: the warning', icon: 'bolt' },
      { id: 'strikes', name: 'Strikes', title: 'Boss attacks and beams: the strike', icon: 'meteor' },
      { id: 'wishes', name: 'To change', title: 'To be changed', icon: 'edit' },
    ],
  },
] as const satisfies readonly MenuPage[];

export type MenuPageId = (typeof MENU_PAGES)[number]['id'];
/** The parts of one page. */
export type PartId<P extends MenuPageId> = Extract<(typeof MENU_PAGES)[number], { id: P }>['parts'][number]['id'];

export const pageIndex = (id: MenuPageId): number => MENU_PAGES.findIndex((page) => page.id === id);

export function partsOf(id: MenuPageId): readonly MenuPart[] {
  return MENU_PAGES.find((page) => page.id === id)?.parts ?? [];
}
