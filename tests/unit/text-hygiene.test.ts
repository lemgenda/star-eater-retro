import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

// CLAUDE.md bans emojis everywhere; this guards every tracked text file
// against them and against broken encodings (mojibake, stray control
// characters, a byte order mark, CRLF, decomposed or invalid UTF-8,
// which decodes to the replacement character).
const BINARY = new Set(['.png', '.ico', '.jpg', '.webp', '.avif', '.woff2', '.ttf', '.opus', '.m4a', '.mp3']);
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
const isStrayControl = (code: number): boolean =>
  (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) || code === 0x7f;

function findProblems(file: string): string[] {
  const text = new TextDecoder('utf-8').decode(readFileSync(join(root, file)));
  const found = PROBLEMS.filter(([, pattern]) => pattern.test(text)).map(([name]) => `${file}: ${name}`);
  let control = false;
  for (let i = 0; i < text.length && !control; i += 1) control = isStrayControl(text.charCodeAt(i));
  if (control) found.push(`${file}: control character`);
  if (text.normalize('NFC') !== text) found.push(`${file}: decomposed (non-NFC) text`);
  return found;
}

describe('text hygiene', () => {
  it('finds tracked text files to check', () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it('has no emoji or broken encoding in any tracked text file', () => {
    expect(files.flatMap(findProblems)).toEqual([]);
  });
});
