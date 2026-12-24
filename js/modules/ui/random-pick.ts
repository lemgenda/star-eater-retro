/** Random picks for the decorative backgrounds; never the simulation's seeded generator. */
export function randomIndex(length: number, random: () => number): number {
  return Math.min(length - 1, Math.max(0, Math.floor(random() * length)));
}

export function choose<T>(items: readonly T[], random: () => number): T {
  const item = items[randomIndex(items.length, random)];
  if (item === undefined) throw new Error('Cannot choose from an empty background layer');
  return item;
}

export function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1, random);
    [result[i], result[j]] = [result[j] as T, result[i] as T];
  }
  return result;
}

/** Each cell with the given chance, but always at least one. */
export function randomCells(length: number, probability: number, random: () => number): Set<number> {
  const result = new Set<number>();
  for (let index = 0; index < length; index++) {
    if (random() < probability) result.add(index);
  }
  if (result.size === 0) result.add(randomIndex(length, random));
  return result;
}
