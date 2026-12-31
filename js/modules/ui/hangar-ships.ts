/**
 * The pictures and films of the ships in the Futuristic hangar, and where the
 * parts of each ship are. A film is one loop of the ship on its platform; a
 * mark is the frame that shows a part best and the place of the part in that
 * frame, in pixels of the film.
 */
import type { CanonicalFuturisticShipDesign } from '../../../shared/ship-designs.ts';
import { assetId } from '../render/asset-id.ts';
import type { HangarPart } from './hangar-cards.ts';
import { STAGE } from './hangar-outfit.ts';

export const FILM = { ...STAGE, framesPerSecond: 24, seconds: 10 } as const;

type Mark = readonly [x: number, y: number, frame: number];
type Marks = Readonly<Record<HangarPart, Mark>>;

const urls = (files: Record<string, string>): ReadonlyMap<string, string> =>
  new Map(Object.entries(files).map(([path, url]) => [assetId(path), url]));

const PICTURES = urls(import.meta.glob<string>(
  '../../../assets/images/styles/futuristic/hud/hangar/{still,emblem,parts}-*.webp',
  { query: '?url', import: 'default', eager: true },
));
const FILMS = urls(import.meta.glob<string>('../../../assets/video/hangar/*.mp4', { query: '?url', import: 'default', eager: true }));

const MARKS: Readonly<Record<CanonicalFuturisticShipDesign, Marks>> = {
  comet: { hull: [420, 305, 105], shield: [612, 222, 0], engines: [692, 205, 105], blasters: [545, 305, 105], lasers: [318, 368, 105], ion: [486, 216, 0] },
  hunter: { hull: [490, 295, 105], shield: [605, 228, 0], engines: [672, 195, 0], blasters: [605, 362, 105], lasers: [490, 398, 105], ion: [492, 215, 0] },
  shadow: { hull: [530, 310, 105], shield: [605, 255, 0], engines: [600, 192, 0], blasters: [455, 312, 105], lasers: [590, 372, 105], ion: [487, 216, 0] },
  striker: { hull: [520, 305, 105], shield: [505, 250, 0], engines: [597, 190, 0], blasters: [700, 337, 105], lasers: [602, 426, 105], ion: [487, 216, 0] },
  thunder: { hull: [390, 310, 105], shield: [606, 226, 0], engines: [702, 203, 105], blasters: [498, 330, 105], lasers: [288, 366, 105], ion: [487, 216, 0] },
  santa: { hull: [400, 280, 105], shield: [481, 245, 0], engines: [287, 262, 105], blasters: [518, 215, 105], lasers: [740, 296, 105], ion: [573, 157, 0] },
  starfighter: { hull: [480, 295, 105], shield: [605, 228, 0], engines: [672, 195, 0], blasters: [580, 340, 105], lasers: [450, 385, 105], ion: [490, 215, 0] },
  battlestar: { hull: [480, 295, 105], shield: [605, 228, 0], engines: [672, 195, 0], blasters: [580, 340, 105], lasers: [450, 385, 105], ion: [490, 215, 0] },
  scout: { hull: [480, 295, 105], shield: [605, 228, 0], engines: [672, 195, 0], blasters: [580, 340, 105], lasers: [450, 385, 105], ion: [490, 215, 0] },
  interceptor: { hull: [480, 295, 105], shield: [605, 228, 0], engines: [672, 195, 0], blasters: [580, 340, 105], lasers: [450, 385, 105], ion: [490, 215, 0] },
};

export interface HangarShip {
  readonly still: string;
  readonly film: string;
  readonly emblem: string;
  /** The six part pictures side by side, in the order of `HANGAR_PARTS`. */
  readonly parts: string;
  readonly marks: Marks;
}

function url(files: ReadonlyMap<string, string>, id: string): string {
  const found = files.get(id);
  if (found === undefined) throw new Error(`The hangar has no file ${id}`);
  return found;
}

export const hangarShip = (design: CanonicalFuturisticShipDesign): HangarShip => ({
  still: url(PICTURES, `still-${design}`),
  film: url(FILMS, design),
  emblem: url(PICTURES, `emblem-${design}`),
  parts: url(PICTURES, `parts-${design}`),
  marks: MARKS[design],
});
