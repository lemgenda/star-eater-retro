/**
 * What a spawn rarity means in seconds, for the spawn tables of the game and
 * for the Worker, which believes no pickup that came too early.
 */

interface RarityRow {
  readonly cooldown: number;
  readonly recovery: number;
}

/** `collectables.rarities` and `collectables.rarityFit` in data/game.json. */
export interface RarityRules {
  readonly rarities: Readonly<Record<'1' | '2' | '3' | '4' | '5' | '6' | '7' | '8', RarityRow>>;
  readonly rarityFit: { readonly fromRarity: number; readonly cooldown: number; readonly exponent: number; readonly product: number };
}

const row = (rarities: RarityRules['rarities'], r: number): RarityRow => rarities[String(r) as keyof RarityRules['rarities']];

/**
 * Cooldown and recovery for a decimal rarity (spec 20.8, P-10). Whole
 * rarities 1 to 8 read the table; between two rows both values are
 * interpolated in log space; above the fit's start, cooldown follows the
 * power fit and recovery is the fit's product over the cooldown.
 */
export function rarityTiming(rules: RarityRules, rarity: number): { cooldown: number; recovery: number } {
  const fit = rules.rarityFit;
  if (rarity > fit.fromRarity) {
    const cooldown = fit.cooldown * (rarity / fit.fromRarity) ** fit.exponent;
    return { cooldown, recovery: fit.product / cooldown };
  }
  const clamped = Math.max(1, rarity);
  const low = Math.floor(clamped);
  const a = row(rules.rarities, low);
  if (low === clamped) return { cooldown: a.cooldown, recovery: a.recovery };
  const b = row(rules.rarities, low + 1);
  const f = clamped - low;
  const logLerp = (x: number, y: number): number => Math.exp(Math.log(x) + (Math.log(y) - Math.log(x)) * f);
  return { cooldown: logLerp(a.cooldown, b.cooldown), recovery: logLerp(a.recovery, b.recovery) };
}
