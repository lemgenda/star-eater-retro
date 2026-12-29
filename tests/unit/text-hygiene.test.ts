import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

// CLAUDE.md bans emojis everywhere; this guards every tracked text file
// against them and against broken encodings (mojibake, stray control
// characters, a byte order mark, CRLF, decomposed or invalid UTF-8,
// which decodes to the replacement character).
const BINARY = new Set(['.webp', '.woff2', '.ttf', '.mp3', '.mp4', '.onnx']);
const root = process.cwd();
const files = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
  .split('\0')
  .filter((file) => file !== '' && !BINARY.has(extname(file)));

const PROBLEMS: readonly (readonly [string, RegExp])[] = [
  ['emoji', /\p{Extended_Pictographic}|\u{FE0F}|\u{200D}/u],
  // UTF-8 read as Latin-1: a lead byte shown as A-tilde .. A-ring, or the
  // "a-circumflex euro" of a curly quote, then the replacement character.
  ['mojibake', /[\u{C2}-\u{C5}][\u{80}-\u{BF}]|\u{E2}\u{20AC}|\u{FFFD}/u],
  // A bare combining mark renders as a broken glyph; write it as an escape.
  ['raw combining mark', /\p{M}/u],
  ['byte order mark', /\u{FEFF}/u],
  ['CRLF line ending', /\r\n/u],
];

/** C0 controls other than tab, line feed and carriage return, and DEL. */
const STRAY_CONTROLS = [...Array.from({ length: 0x20 }, (_, code) => code).filter((code) => ![0x09, 0x0a, 0x0d].includes(code)), 0x7f].map(
  (code) => String.fromCharCode(code),
);

function findProblems(file: string): string[] {
  const text = new TextDecoder('utf-8').decode(readFileSync(join(root, file)));
  const found = PROBLEMS.filter(([, pattern]) => pattern.test(text)).map(([name]) => `${file}: ${name}`);
  if (STRAY_CONTROLS.some((control) => text.includes(control))) found.push(`${file}: control character`);
  if (text.normalize('NFC') !== text) found.push(`${file}: decomposed (non-NFC) text`);
  return found;
}

describe('text hygiene', () => {
  it('finds tracked text files to check', () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it('has no emoji or broken encoding in any tracked text file', () => {
    expect(files.flatMap(findProblems)).toEqual([]);
  }, 30_000);

  it('calls the big bosses of Survival no mini bosses: only they give a perk and a checkpoint', () => {
    // The old name was written with a hyphen; the file names of the real mini bosses are not meant.
    const old = /mini-boss(?!es\.json|-)/iu;
    const pages = ['manual.html', 'manual-hr.html', 'src/docs/game-spec.html', 'src/docs/game-spec-hr.html', 'js/modules/ui/strings-en.ts', 'js/modules/ui/strings-hr.ts', 'docs/game-design-spec.md'];
    expect(pages.filter((page) => readFileSync(join(root, page), 'utf8').split('\n').some((line) => old.test(line)))).toEqual([]);
  });
});
