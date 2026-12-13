/** Name rules and word blocklist (spec 14 and 14.1). */
import { NAME_PATTERN } from '../../../../shared/leaderboard-contract.ts';

/** Normalised forms; matching ignores case, spaces and common digit swaps. */
const BLOCKLIST: readonly string[] = [
  'fuck',
  'shit',
  'cunt',
  'bitch',
  'whore',
  'nigger',
  'nigga',
  'faggot',
  'retard',
  'nazi',
  'hitler',
  'kurac',
  'picka',
  'jebem',
  'kurva',
  'peder',
  'pizda',
];

const SWAPS: Readonly<Record<string, string>> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' };

export function normalise(name: string): string {
  return name
    .toLowerCase()
    .replace(/[013457@$]/g, (c) => SWAPS[c] ?? c)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z]/g, '');
}

export const isBlocked = (name: string): boolean => {
  const n = normalise(name);
  return BLOCKLIST.some((word) => n.includes(word));
};

const replacementName = (seed: number): string => `PILOT${String(seed % 10000).padStart(4, '0')}`;

/** Returns the stored name: the trimmed input, or a replacement. */
export function filterName(name: string, seed: number): string {
  const trimmed = name.trim().replace(/\s+/g, ' ');
  if (!NAME_PATTERN.test(trimmed) || isBlocked(trimmed)) return replacementName(seed);
  return trimmed;
}
