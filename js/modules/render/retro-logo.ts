/**
 * The logo of the game in the Retro style, as pixels: the ship in its ring as
 * one string per row, and the two words from letters of five by five squares.
 * Square, the words stand over the ship; on the name plate, beside it.
 */
export type LogoShape = 'square' | 'plate';

export interface LogoPixels {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray<ArrayBuffer>;
}

const COLOURS: Readonly<Record<string, string>> = {
  k: '#2f9fc4', b: '#8c7fd0', q: '#5fb4cf', w: '#8fdcea', p: '#130c3a', m: '#28367f',
  a: '#0a0820', o: '#d6329f', t: '#ffd23f', c: '#fff3b0', d: '#ff9a2e', e: '#1b1450',
  f: '#3a7fa6', g: '#c9d6ea', h: '#ff5fc0', i: '#ffd9f1',
};

const EMBLEMS: Readonly<Record<LogoShape, readonly string[]>> = {
  square: [
    '................................................................................................................',
    '.......................................................k........................................................',
    '.......................................................k........................................................',
    '.......................................................k........................................................',
    '.......................................................k........................................................',
    '.......................................................k........................................................',
    '.......................................................k........................................................',
    '..........................................b............k..............b.........................................',
    '.........................................bb............k..............bb........................................',
    '........................................bbq............k..............qbb.......................................',
    '.......................................bbbq............k..............qbbb......................................',
    '......................................bbbbw.......kkkkkkkkkkkkk.......wbbbb.....................................',
    '.....................................bbbbqw..kkkkkppppppmppppppkkkkk..wqbbbb....................................',
    '....................................bbbbbqwkkpppppppppppmpppppppppppkkwqbbbbb...................................',
    '..................................bbbbbbbqwpppppppppppppmpppppppppppppwqbbbbbbb.................................',
    '.................................bbbbbbbqqwpppppppppppppmpppppppppppppwqqbbbbbbb................................',
    '................................bbbbbbbbqqwpppppppppppppmpppppppppppppwqqbbbbbbbb...............................',
    '...............................bbbbbbbbqqwwpppppppppppppmpppppppppppppwwqqbbbbbbbb..............................',
    '..............................bbbbbbbbbqqwwpppppppppppppmpppppppppppppwwqqbbbbbbbbb.............................',
    '...................k.........bbbbbbbbbbqqwwpppppppppppppmpppppppppppppwwqqbbbbbbbbbb........k...................',
    '....................k.......bbbbbbbbbbqqqwwpppppppppppppmpppppppppppppaaaqqbbbbbbbbbb......k....................',
    '.....................k.....bbbbbbbbbbbqqqwwpppppppooooooooooooppppppppataqqbbbbbbbbbbb....k.....................',
    '......................k...kbbbbbbbbbbbqqqwwpppooooppppppmpppppoooopaaaataaaabbbbbbbbbbk..k......................',
    '.......................k.kbbbbbbbbbbbqqqqwwoooppppppppppmpppppppppoatttctttabbbbbbbbbbbkk.......................',
    '........................kpbbbbbbbbbbbqqqwwwpppppppppppppmppppppppppaatccttaabbbbbbbbbbbpk.......................',
    '.......................kpbbbbbbbbbbbbqqqwwwpppppppppppppmpppppppppppaatttaaqbbbbbbbbbbbbpk......................',
    '......................kpbbbbbbbbbbbbqqqqwwwpppppppppppppmpppppppppppaddaddaqqbbbbbbbbbbbbpk.....................',
    '......................kpbbbbbbbbbbbbqqqqwwwpppppppppppppmpppppppppppadaaadaqqbbbbbbbbbbbbpk.....................',
    '.....................kpbbbbbbbbbbbbbqqqqwwwpppppppppppppmpppppppppppaaawaaaqqbbbbbbbbbbbbbpk....................',
    '....................kppbbbbbbbbbbbbqqqqqwwwpppppppppppppmpppppppppppppwwwqqqqqbbbbbbbbbbbbppk...................',
    '...................kppbbbbbbbbbbbbbqqqqwwwppppppppppppppmppppppppppppppwwwqqqqbbbbbbbbbbbbbppk..................',
    '...................kpbbbbbbbbbbbbbqqqqqwwwppppppppppppppmppppppppppppppwwwqqqqqbbbbbbbbbbbbbpk..................',
    '..................kppbbbbbbbbbbbbbqqqqqwwwppppppppppppppmppppppppppppppwwwqqqqqbbbbbbbbbbbbbppk.................',
    '.................kppbbbbbbbbbbbbbbqqqqqwwwppppppppppppppmppppppppppppppwwwqqqqqbbbbbbbbbbbbbbppk................',
    '.................kppbbbbbbbbbbbbbqqqqqqwwwppppppppppppppqppppppppppppppwwwqqqqqqbbbbbbbbbbbbbppk................',
    '................kppbbbbbbbbbbbbbbqqqqqqwwwpppppppppppppwqqpppppppppppppwwwqqqqqqbbbbbbbbbbbbbbppk...............',
    '................kppbbbbbbbbbbbbbbqqqqqwwwwpppppppppppppwqqpppppppppppppwwwwqqqqqbbbbbbbbbbbbbbppk...............',
    '...............kpppbbbbbbbbbbbbbqqqqqqwwwwppppppppppppwwqqqppppppppppppwwwwqqqqqqbbbbbbbbbbbbbpppk..............',
    '...............kppbbbbbbbbbbbbbbqqqqqqwwwwppppppppppppwwqqqppppppppppppwwwwqqqqqqbbbbbbbbbbbbbbppk..............',
    '..............kpppbbbbbbbbbbbbbbqqqqqqwwwwpppppppppppwwwqqqqpppppppppppwwwwqqqqqqbbbbbbbbbbbbbbpppk.............',
    '..............kpppbbbbbbbbbbbbbqqqqqqqwwwwppppppppppwwwweqqqqppppppppppwwwwqqqqqqqbbbbbbbbbbbbbpppk.............',
    '..............kpppbbbbbbbbbbbbbqqqqqqqwwwwppppppppppwwwweqqqqppppppppppwwwwqqqqqqqbbbbbbbbbbbbbpppk.............',
    '.............kpppbbbbbbbbbbbbbbqqqqqqqwwwwpppppppppwwwweeeqqqqpppppppppwwwwqqqqqqqbbbbbbbbbbbbbbpppk............',
    '.............kpppbbbbbbbbbbbbbqqqqqqqwwwwwpppppppppwwwweeeqqqqpppppppppwwwwwqqqqqqqbbbbbbbbbbbbbpppk............',
    '.............kpppbbbbbbbbbbbbbqqqqqqqwwwwwppppppppwwwweeeeeqqqqppppppppwwwwwqqqqqqqbbbbbbbbbbbbbpppk............',
    '............kppppbbbbbbbbbbbbqqqqqqqqwwwwwppppppppwwwweeeeeqqqqppppppppwwwwwqqqqqqqqbbbbbbbbbbbbppppk...........',
    '............kpppbbbbbbbbbbbbbqqqqqqqqwwwwwppppppppwwweeeeeeeqqqppppppppwwwwwqqqqqqqqbbbbbbbbbbbbbpppk...........',
    '............kpppbbbbbbbbbbbbbqqqqqqqqwwwwqppppppppwwweeeeeeeqqqppppppppqwwwwqqqqqqqqbbbbbbbbbbbbbpppk...........',
    '............kpppbbbbbbbbbbbbqqqqqqqqqwwwwqwpppppppwweeeeeeeeeqqpppppppwqwwwwqqqqqqqqqbbbbbbbbbbbbpppk...........',
    '............kpppbbbbbbbbbbbbqqqqqqqqwwwwwqwwppppppwwwwwwqqqqqqqppppppwwqwwwwwqqqqqqqqbbbbbbbbbbbbpppk...........',
    '...........kpppbbbbbbbbbbbbbqqqqqqqqwwwwqqwwwpppppwwwwwwqqqqqqqpppppwwwqqwwwwqqqqqqqqbbbbbbbbbbbbbpppk..........',
    '...........kpppbbbbbbbbbbbbqqqqqqqqqwwwwqqwwwwppppwwwwwwqqqqqqqppppwwwwqqwwwwqqqqqqqqqbbbbbbbbbbbbpppk..........',
    '...........kppppqppppoppppbqqqqqqqqqwwwwqqwwwwwpppwwwwwwqqqqqqqpppwwwwwqqwwwwqqqqqqqqqbpppopppppqppppk..........',
    '...........kpppppqqqqqqqqqqqqqqqqqqfppppqqwwwwwwppwwwwwwqqqqqqqppwwwwwwqqppppfqqqqqqqqqqqqqqqqqqpppppk..........',
    '...........kppppppqqqqqqqqqqqqqqqqqffffqqqqwwwwwwpwwwwwwqqqqqqqpwwwwwwqqqqffffqqqqqqqqqqqqqqqqqppppppk..........',
    '...........kpppppppqqqqqqqqqqqqqqqqffffqqqqwwwwwwwwwwwwwqqqqqqqwwwwwwwqqqqffffqqqqqqqqqqqqqqqqpppppppk..........',
    '.kkkkkkkkkkkmmmmmmmmmqqqqqqqqqqqqqqffffqqqqwwwwwwwwwwwwwqqqqqqqwwwwwwwqqqqffffqqqqqqqqqqqqqqmmmmmmmmmkkkkkkkkkk.',
    '...........kpppppppppoqqqqqqqqqqqqfffffqqqqwwwwwwwwwwwwwqqqqqqqwwwwwwwqqqqfffffqqqqqqqqqqqqppppppppppk..........',
    '...........kpppppppppopqqqqqqqqqqqfffffqqqqwwwwwwwwwwwwwqqqqqqqwwwwwwwqqqqfffffqqqqqqqqqqqoppppppppppk..........',
    '...........kpppppppppoppqqqqqqqqqqffffqqqqbwwwwwwwwwwwwwqqqqqqqwwwwwwwbqqqqffffqqqqqqqqqqpoppppppppppk..........',
    '...........kpppppppppopppqqqqqqqqqffffqqqqbwwwwwwwwwwwwwqqqqqqqwwwwwwwbqqqqffffqqqqqqqqqppoppppppppppk..........',
    '...........kpppppppppoppppqqqqqqqqffffqqqqbwwwwwwwwwwwwwqqqqqqqwwwwwwwbqqqqffffqqqqqqqqpppoppppppppppk..........',
    '...........kppppppppppoppppqqqqqqqffffqqqbbwwwwwwwwwwwwwqqqqqqqwwwwwwwbbqqqffffqqqqqqqpppopppppppppppk..........',
    '............kpppppppppopppppqqqqqqfffqqqqbbbwwwwwwwwwwwwqqqqqqqwwwwwwbbbqqqqfffqqqqqqppppoppppppppppk...........',
    '............kpppppppppopppppppqqqffffqqqqbbbwwwwwwwwwwwwqqqqqqqwwwwwwbbbqqqqffffqqqppppppoppppppppppk...........',
    '............kpppppppppoppppppppqqffffqqqqbbbwwwwwwwwwwwwqqqqqqqwwwwwwbbbqqqqffffqqpppppppoppppppppppk...........',
    '............kppppppppppoppppppppqffffqqqqbbbwwwwwwwwwwwwqqqqqqqwwwwwwbbbqqqqffffqpppppppopppppppppppk...........',
    '............kppppppppppopppppppppffffqqqbbbbwwwwwwwwwwwwqqqqqqqwwwwwwbbbbqqqffffppppppppopppppppppppk...........',
    '.............kpppppppppopppppppppffffqqqbbbbwwwwwwwfffffffffffqwwwwwwbbbbqqqffffppppppppoppppppppppk............',
    '.............kppppppppppoppppppppffffqqqbbbbbwwwwwppfffffffffppwwwwwbbbbbqqqffffpppppppopppppppppppk............',
    '.............kppppppppppoppppppppffffqqqbbbbbwwpppppfffffffffpppppwwbbbbbqqqffffpppppppopppppppppppk............',
    '..............kppppppppppopppppppffffqqqbbbbbwfffffffffffffffffffffwbbbbbqqqffffppppppopppppppppppk.............',
    '..............kppppppppppopppppppffffqqbbbbbbwffffffffffmffffffffffwbbbbbbqqffffppppppopppppppppppk.............',
    '..............kpppppppppppopppppppffpqqbbbbbbwwfffffffffmfffffffffwwbbbbbbqqpffppppppoppppppppppppk.............',
    '...............kppppppppppopppppppffpqqbbbbbbwwfffffffffmfffffffffwwbbbbbbqqpffppppppopppppppppppk..............',
    '...............kpppppppppppoppppppffpqqbbbbbbwwfffffffffmfffffffffwwbbbbbbqqpffpppppoppppppppppppk..............',
    '................kpppppppppppopppppffpqqbbbbbbwwwffffffffmffffffffwwwbbbbbbqqpffppppoppppppppppppk...............',
    '................kppppppppppppoppppfppqbbbbbbbwwwffffffffmffffffffwwwbbbbbbbqppfpppopppppppppppppk...............',
    '.................kpppppppppppoppppfpqqbbbbbbbwwwffffffffmffffffffwwwbbbbbbbqqpfpppoppppppppppppk................',
    '.................kppppppppppppopppppqqbbbbbbwwwwwfffffffmfffffffwwwwwbbbbbbqqppppopppppppppppppk................',
    '..................kppppppppppppoppppqqbbbbbbwwwwqqqqqqqqmqqqqqqqqwwwwbbbbbbqqpppopppppppppppppk.................',
    '...................kppppppppppppopppqqbbbbbbwwwwqqqqqqqqmqqqqqqqqwwwwbbbbbbqqppopppppppppppppk..................',
    '...................kpppppppppppppoopqbbbbbbbwwwwqqqqqqqqmqqqqqqqqwwwwbbbbbbbqooppppppppppppppk..................',
    '....................kppppppppppppppoqbbbbbbbwwwwqqqqqqqpmpqqqqqqqwwwwbbbbbbbqpppppppppppppppk...................',
    '.....................kppppppppppppppqbbbbbbbwwwwqqqqqqqpmpqqqqqqqwwwwbbbbbbbqppppppppppppppk....................',
    '......................kpppppppppppppqbbbbbbbwwwwqqqqqqqpmpqqqqqqqwwwwbbbbbbbqpppppppppppppk.....................',
    '......................kpppppppppppppqbbbbbbbwwwwqqqqqqqpmpqqqqqqqwwwwbbbbbbbqpppppppppppppk.....................',
    '.......................kppppppppppppbbbbbboppwwwqqqqqqqpmpqqqqqqqwwwpoobbbbbbppppppppppppk......................',
    '.......................kkpppppppppppbbbppppooowwqqqqqqppmppqqqqqqwwoopppppbbbpppppppppppk.......................',
    '......................k..kppppppppppbpppppppppowqqqqqqppmppqqqqqqwppppppppppbppppppppppk.k......................',
    '.....................k....kkppppppppppppppppppppqqqqqqoooooqqqqqqppppppppppppppppppppkk...k.....................',
    '....................k.......kpppppppppppppppppppggggggppmppggggggpppppppppppppppppppk......k....................',
    '...................k.........kppppppppppppppppppggggggppmppggggggppppppppppppppppppk........k...................',
    '..............................kkppppppppppppppppggggggppmppggggggppppppppppppppppkk.............................',
    '................................kpppppppppppppppgggggpppmpppgggggpppppppppppppppk...............................',
    '.................................kkpppppppppppppgggggpppmpppgggggpppppppppppppkk................................',
    '...................................kkpppppppppppgggggpppmpppgggggpppppppppppkk..................................',
    '.....................................kkppppppppphiiiihppmpphiiiihpppppppppkk....................................',
    '.......................................kkkpppppphiiiihppmpphiiiihppppppkkk......................................',
    '..........................................kkkppphiiihhppmpphhiiihpppkkk.........................................',
    '.............................................kkkhiiihpppmppphiiihkkk............................................',
    '.................................................hiihkkkkkkkhiih................................................',
    '.................................................hiih...k...hiih................................................',
    '.................................................hihh...k...hhih................................................',
    '.................................................hihh...k...hhih................................................',
    '.................................................hih....k....hih................................................',
    '.................................................hhh....k....hhh................................................',
    '.................................................hhh....k....hhh................................................',
    '.................................................hhh....k....hhh................................................',
    '..................................................hh....k....hh.................................................',
    '..................................................h.....k.....h.................................................',
    '..................................................h...........h.................................................',
  ],
  plate: [
    '........................................................',
    '........................................................',
    '........................................................',
    '...........................k............................',
    '...........................k............................',
    '...........................k............................',
    '.....................b.....k.......b....................',
    '....................bb.....k.......bb...................',
    '...................bbq..kkkkkkkkk..qbb..................',
    '..................bbbqkkppppmppppkkqbbb.................',
    '.................bbbbwppppppmpppppaaabbb................',
    '................bbbbqwppppppmpppppatabbbb...............',
    '..........k....bbbbbqwppppppmppaaaataaaabb...k..........',
    '...........k..bbbbbqqwppoooooooatttctttabbb.k...........',
    '............kkbbbbbqqwooppppmppaatccttaabbbk............',
    '............kbbbbbbqqwppppppmpppaatttaabbbbbk...........',
    '...........kpbbbbbqqqwppppppmpppaddaddabbbbbpk..........',
    '..........kpbbbbbbqqwwppppppmpppadaaadabbbbbbpk.........',
    '..........kbbbbbbbqqwwppppppmpppaaawaaabbbbbbbk.........',
    '.........kpbbbbbbqqqwwppppppqppppppwwqqqbbbbbbpk........',
    '........kpbbbbbbbqqqwwpppppwqqpppppwwqqqbbbbbbbpk.......',
    '........kpbbbbbbbqqqwwpppppwqqpppppwwqqqbbbbbbbpk.......',
    '........kbbbbbbbqqqqwwppppwweqqppppwwqqqqbbbbbbbk.......',
    '.......kpbbbbbbbqqqqwwppppwweqqppppwwqqqqbbbbbbbpk......',
    '.......kpbbbbbbqqqqqwwpppwweeeqqpppwwqqqqqbbbbbbpk......',
    '.......kpbbbbbbqqqqwwwpppwweeeqqpppwwwqqqqbbbbbbpk......',
    '......kpbbbbbbbqqqqwwqpppweeeeeqpppqwwqqqqbbbbbbbpk.....',
    '......kpbbbbbbqqqqqwwqwppwwwqqqqppwqwwqqqqqbbbbbbpk.....',
    '......kppqpopbqqqqqwwqwwpwwwqqqqpwwqwwqqqqqboppqppk.....',
    '......kpppqqqqqqqqffqqwwwwwwqqqqwwwqqffqqqqqqqqpppk.....',
    '.kkkkkkmmmmqqqqqqqffqqwwwwwwqqqqwwwqqffqqqqqqqmmmmkkkkk.',
    '......kppppoqqqqqqffqqwwwwwwqqqqwwwqqffqqqqqqpppppk.....',
    '......kppppoppqqqqffqbwwwwwwqqqqwwwbqffqqqqpopppppk.....',
    '......kppppopppqqffqqbwwwwwwqqqqwwwbqqffqqppopppppk.....',
    '......kpppppopppqffqqbwwwwwwqqqqwwwbqqffqppoppppppk.....',
    '.......kppppoppppffqbbwwwwwwqqqqwwwbbqffpppopppppk......',
    '.......kppppoppppffqbbbwwwfffffqwwbbbqffpppopppppk......',
    '.......kpppppopppffqbbbwfffffffffwbbbqffppoppppppk......',
    '........kppppopppffqbbbwffffmffffwbbbqffppopppppk.......',
    '........kpppppoppffqbbbwffffmffffwbbbqffpoppppppk.......',
    '........kppppppopfpbbbbwwfffmfffwwbbbbpfopppppppk.......',
    '.........kppppppofqbbbbwwfffmfffwwbbbbqfpppppppk........',
    '..........kppppppoqbbbwwqqqqmqqqqwwbbbqpppppppk.........',
    '..........kpppppppqbbbwwqqqqmqqqqwwbbbqpppppppk.........',
    '...........kppppppbbbbwwqqqqmqqqqwwbbbbppppppk..........',
    '............kpppppbbbowwqqqpmpqqqwwpbbbpppppk...........',
    '...........k.kppppbppppwqqqoooqqqwppppbppppkk...........',
    '..........k...kpppppppppgggpmpgggpppppppppk..k..........',
    '...............kkpppppppgggpmpgggpppppppkk..............',
    '.................kppppppgggpmpgggppppppk................',
    '..................kkkppphiipmpiihpppkkk.................',
    '.....................kkkhiipmpiihkkk....................',
    '........................hihkkkhih.......................',
    '........................hih.k.hih.......................',
    '.........................i..k..i........................',
    '.........................h..k..h........................',
    '.........................h..k..h........................',
    '.........................h.....h........................',
  ],
};

const LETTERS = {
  S: ['#####', '#....', '#####', '....#', '#####'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..'],
  A: ['.###.', '#...#', '#####', '#...#', '#...#'],
  R: ['####.', '#...#', '####.', '#.##.', '#..##'],
  E: ['#####', '#....', '####.', '#....', '#####'],
} as const;
type Letter = keyof typeof LETTERS;

interface Word {
  readonly letters: readonly Letter[];
  readonly x: number;
  readonly y: number;
  /** The width of a square of a letter, and the space between letters. */
  readonly square: number;
  readonly gap: number;
}

/** The height of a square of a letter. */
const SQUARE_HEIGHT = 3;
const LETTER_ROWS = 5;
const STAR = ['S', 'T', 'A', 'R'] as const;
const EATER = ['E', 'A', 'T', 'E', 'R'] as const;

const LAYOUTS: Readonly<Record<LogoShape, { readonly width: number; readonly height: number; readonly emblem: readonly [number, number]; readonly words: readonly Word[] }>> = {
  square: {
    width: 112,
    height: 112,
    emblem: [0, 0],
    words: [{ letters: STAR, x: 13, y: 38, square: 4, gap: 2 }, { letters: EATER, x: 2, y: 58, square: 4, gap: 2 }],
  },
  plate: {
    width: 200,
    height: 58,
    emblem: [64, 0],
    words: [{ letters: STAR, x: 5, y: 17, square: 3, gap: 1 }, { letters: EATER, x: 116, y: 17, square: 3, gap: 1 }],
  },
};

const OUTLINE = '#0a0820';
const SHADOW = '#3a2a8c';
/** The bands of the letters from top to bottom, with the last row of each. */
const BANDS = [[0, '#d9fbff'], [4, '#7fe3f2'], [8, '#2f9fc4'], [11, '#d6329f'], [14, '#ff8fd0']] as const;

function wordPixels(word: Word): (readonly [number, number])[] {
  return word.letters.flatMap((letter, order) =>
    LETTERS[letter].flatMap((row, line) =>
      Array.from(row).flatMap((mark, column) =>
        mark === '.' ? [] : Array.from({ length: word.square * SQUARE_HEIGHT }, (_, i) => [
          word.x + order * (LETTER_ROWS * word.square + word.gap) + column * word.square + (i % word.square),
          word.y + line * SQUARE_HEIGHT + Math.floor(i / word.square),
        ] as const))));
}

export function retroLogo(shape: LogoShape): LogoPixels {
  const { width, height, emblem, words } = LAYOUTS[shape];
  const data = new Uint8ClampedArray(width * height * 4);
  const put = (x: number, y: number, colour: string): void => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const value = Number.parseInt(colour.slice(1), 16);
    data.set([value >> 16, (value >> 8) & 255, value & 255, 255], (y * width + x) * 4);
  };
  for (const [y, row] of EMBLEMS[shape].entries()) {
    for (const [x, mark] of Array.from(row).entries()) {
      const colour = COLOURS[mark];
      if (colour !== undefined) put(x + emblem[0], y + emblem[1], colour);
    }
  }
  for (const word of words) {
    const pixels = wordPixels(word);
    for (const [x, y] of pixels) {
      for (let by = -1; by <= 2; by += 1) for (let bx = -1; bx <= 2; bx += 1) put(x + bx, y + by, OUTLINE);
    }
    for (const [x, y] of pixels) put(x + 1, y + 1, SHADOW);
    for (const [x, y] of pixels) put(x, y, (BANDS.find(([last]) => y - word.y <= last) ?? BANDS[0])[1]);
  }
  return { width, height, data };
}
