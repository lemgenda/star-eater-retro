/**
 * The cockpit of the start screen as shapes, in units of the picture the
 * Futuristic style shows (1344 by 756). Modern draws them as vectors
 * (cockpit-modern.ts), Retro as pixels (cockpit-retro.ts), so the buttons lie
 * on the same panels in every style (cockpit-layout.ts).
 */
export const PICTURE = { width: 1344, height: 756 } as const;

export type Point = readonly [x: number, y: number];
/** The right half is the mirror image of the left half: x becomes MIRROR - x. */
const MIRROR = PICTURE.width - 6;

export type Tone =
  | 'hull' | 'roof' | 'post' | 'sill' | 'frame' | 'innerFrame' | 'glass' | 'star' | 'planet' | 'bezel' | 'innerBezel'
  | 'mapScreen' | 'pilotScreen' | 'orbit' | 'sun' | 'nodeWhite' | 'nodeRed' | 'nodeBlue' | 'grid' | 'mark' | 'hinge' | 'ledge'
  | 'plate' | 'side' | 'panel' | 'front' | 'lowerFront' | 'foot' | 'edge' | 'stickEdge' | 'rim' | 'mapRim' | 'pilotRim'
  | 'stick' | 'grip' | 'hat' | 'red' | 'green' | 'blue' | 'off' | 'bolt';

export type Shape =
  | { readonly type: 'area'; readonly tone: Tone; readonly points: readonly Point[]; readonly edge?: Tone }
  | { readonly type: 'line'; readonly tone: Tone; readonly points: readonly Point[] }
  | { readonly type: 'oval'; readonly tone: Tone; readonly at: Point; readonly rx: number; readonly ry: number; readonly filled: boolean }
  | { readonly type: 'star'; readonly tone: Tone; readonly at: Point; readonly bright: boolean }
  | { readonly type: 'planet'; readonly tone: Tone; readonly at: Point; readonly radius: number };

type Mirror = (points: readonly Point[]) => readonly Point[];

const STARS: readonly (readonly [number, number, boolean])[] = [
  [430, 60, false], [470, 130, true], [520, 40, false], [548, 210, false], [585, 95, false], [600, 285, true], [640, 160, false],
  [668, 50, true], [700, 240, false], [742, 110, false], [770, 30, false], [812, 190, true], [850, 80, false], [880, 150, false],
  [900, 40, true], [530, 150, false], [620, 230, false], [455, 30, false], [790, 285, false], [720, 180, false],
];

const ORBITS: readonly Point[] = [[50, 15], [90, 30], [132, 47], [176, 66], [205, 80]];
const NODES: readonly (readonly [number, number, Tone])[] = [
  [52, 281, 'nodeWhite'], [153, 295, 'nodeRed'], [208, 246, 'nodeWhite'], [37, 345, 'nodeRed'], [231, 336, 'nodeBlue'], [150, 360, 'nodeWhite'], [264, 266, 'nodeBlue'],
];
const LAMPS: readonly (readonly [number, number, Tone])[] = [
  [441, 498, 'green'], [441, 521, 'blue'], [441, 545, 'off'], [886, 498, 'green'], [886, 521, 'blue'], [886, 545, 'off'],
];
const MIRROR_BOLTS: readonly Point[] = [
  [414, 477], [912, 477], [428, 568], [898, 568], [547, 409], [781, 409], [416, 600], [922, 600], [416, 700], [922, 700], [450, 370], [888, 370],
];
const SIDE_BOLTS: readonly Point[] = [[274, 56], [330, 96], [398, 292], [416, 360], [226, 522], [370, 484], [240, 648], [380, 610]];

const mirrored: Mirror = (points) => points.map(([x, y]) => [MIRROR - x, y] as const);
const asIs: Mirror = (points) => points;

/** The glass of the left side screen: the campaign map. The pilot's is its mirror image. */
const MAP_GLASS: readonly Point[] = [[-10, 90], [256, 78], [382, 343], [-10, 431]];
export const SIDE_GLASS = { map: MAP_GLASS, pilot: mirrored(MAP_GLASS) } as const;
export type SideScreen = keyof typeof SIDE_GLASS;

const area = (tone: Tone, points: readonly Point[], edge?: Tone): Shape => ({ type: 'area', tone, points, ...(edge === undefined ? {} : { edge }) });
const line = (tone: Tone, points: readonly Point[]): Shape => ({ type: 'line', tone, points });
const dot = (tone: Tone, at: Point, r: number): Shape => ({ type: 'oval', tone, at, rx: r, ry: r, filled: true });

function bothSides(make: (m: Mirror, right: boolean) => readonly Shape[]): Shape[] {
  return [...make(asIs, false), ...make(mirrored, true)];
}

function mapPicture(): Shape[] {
  return [
    ...ORBITS.map(([rx, ry]): Shape => ({ type: 'oval', tone: 'orbit', at: [104, 290], rx, ry, filled: false })),
    { type: 'oval', tone: 'sun', at: [104, 290], rx: 15, ry: 13, filled: true },
    ...NODES.map(([x, y, tone]) => dot(tone, [x, y], 6)),
    line('orbit', [[208, 246], [232, 206], [268, 206]]),
  ];
}

function pilotPicture(): Shape[] {
  const grid = [1, 2, 3, 4, 5].flatMap((i): Shape[] => [
    line('grid', [[1080 - (134 * i) / 6, 78 + (265 * i) / 6], [1349, 90 + (341 * i) / 6]]),
    line('grid', [[1080 + (269 * i) / 6, 78 + (12 * i) / 6], [946 + (403 * i) / 6, 343 + (88 * i) / 6]]),
  ]);
  return [...grid, line('mark', [[1080, 112], [1087, 95], [1112, 97]]), line('mark', [[1006, 300], [1002, 320], [1024, 322]])];
}

/** From back to front. */
export const COCKPIT_SHAPES: readonly Shape[] = [
  area('hull', [[-5, -5], [1349, -5], [1349, 761], [-5, 761]]),
  ...bothSides((m) => [
    area('roof', m([[-5, -5], [318, -5], [338, 48], [-5, 62]]), 'edge'),
    area('post', m([[262, -5], [330, -5], [474, 362], [432, 376], [285, 40]]), 'edge'),
  ]),
  area('sill', [[438, 350], [900, 350], [912, 394], [426, 394]], 'edge'),
  area('frame', [[322, -5], [1014, -5], [884, 336], [866, 352], [472, 352], [454, 336]], 'edge'),
  area('innerFrame', [[340, -5], [996, -5], [872, 326], [858, 340], [480, 340], [466, 326]]),
  area('glass', [[360, -5], [976, -5], [860, 308], [844, 324], [494, 324], [478, 308]], 'rim'),
  ...STARS.map(([x, y, bright]): Shape => ({ type: 'star', tone: 'star', at: [x, y], bright })),
  { type: 'planet', tone: 'planet', at: [742, 208], radius: 62 },
  ...bothSides((m, right) => [
    area('bezel', m([[-10, 52], [285, 40], [432, 376], [-10, 478]]), 'edge'),
    area('innerBezel', m([[-10, 76], [266, 64], [398, 350], [-10, 446]])),
    area(right ? 'pilotScreen' : 'mapScreen', SIDE_GLASS[right ? 'pilot' : 'map'], right ? 'pilotRim' : 'mapRim'),
    ...(right ? pilotPicture() : mapPicture()),
    area('hinge', m([[284, 410], [366, 390], [370, 402], [288, 422]]), 'edge'),
  ]),
  area('ledge', [[426, 394], [912, 394], [948, 442], [390, 442]], 'edge'),
  area('plate', [[539, 395], [789, 395], [789, 423], [539, 423]], 'edge'),
  ...bothSides((m) => [
    area('side', m([[-5, 524], [390, 444], [404, 590], [404, 712], [330, 761], [-5, 761]]), 'edge'),
    area('panel', m([[190, 514], [378, 466], [386, 576], [202, 624]]), 'edge'),
    area('panel', m([[228, 634], [388, 592], [396, 700], [242, 742]]), 'edge'),
    area('panel', m([[-5, 590], [70, 574], [84, 761], [-5, 761]]), 'edge'),
  ]),
  area('front', [[390, 442], [948, 442], [934, 588], [404, 588]], 'edge'),
  area('lowerFront', [[404, 588], [934, 588], [934, 712], [404, 712]], 'edge'),
  area('foot', [[404, 712], [934, 712], [1008, 761], [330, 761]], 'edge'),
  area('panel', [[405, 468], [922, 468], [906, 577], [420, 577]], 'edge'),
  line('edge', [[463, 468], [457, 577]]),
  line('edge', [[863, 468], [868, 577]]),
  ...LAMPS.map(([x, y, tone]) => dot(tone, [x, y], 6)),
  ...MIRROR_BOLTS.map((at) => dot('bolt', at, 3.5)),
  ...bothSides((m) => m(SIDE_BOLTS).map((at) => dot('bolt', at, 3.5))),
  ...bothSides((m) => [
    area('stick', m([[100, 761], [118, 712], [226, 712], [256, 761]]), 'stickEdge'),
    area('grip', m([[84, 690], [118, 662], [204, 662], [216, 690], [198, 716], [104, 716]]), 'stickEdge'),
    area('stick', m([[114, 536], [186, 536], [180, 600], [192, 664], [120, 664], [106, 600]]), 'stickEdge'),
    area('grip', m([[102, 496], [124, 482], [196, 486], [220, 506], [214, 532], [196, 546], [120, 546], [104, 528]]), 'stickEdge'),
    area('hat', m([[114, 496], [140, 496], [140, 520], [114, 520]]), 'stickEdge'),
    ...m([[172, 517]]).map((at) => dot('red', at, 12)),
  ]),
];
