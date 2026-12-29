/**
 * Which bosses meet a player, and how many smaller ships escort them
 * (docs/implementation-plan.md, section 5.2, B2). The score of the player
 * places the wanted threat between the weakest and the strongest group the
 * level allows; the draw picks among the groups that fit best.
 */
import type { GameConfig } from '../config/game-config.ts';
import type { BossDef } from '../config/schemas.ts';
import type { Rng } from '../core/rng.ts';
import { mostMiniBosses, survivalMiniBosses, type MiniBoss } from './mini-boss-levels.ts';
import { bossThreat } from './threat.ts';

interface Group<T> {
  readonly members: readonly T[];
  readonly threat: number;
}

/** Every group of up to `most` different candidates. */
function groupsOf<T>(candidates: readonly T[], threatOf: (item: T) => number, most: number): Group<T>[] {
  const groups: Group<T>[] = [{ members: [], threat: 0 }];
  for (const item of candidates) {
    const threat = threatOf(item);
    const grown = groups.filter((g) => g.members.length < most).map((g) => ({ members: [...g.members, item], threat: g.threat + threat }));
    groups.push(...grown);
  }
  return groups.slice(1);
}

/** A group of up to `most` candidates whose threat fits a score from 0 to 1. */
function chooseGroup<T>(config: GameConfig, rng: Rng, candidates: readonly T[], threatOf: (item: T) => number, most: number, score: number): readonly T[] {
  const groups = groupsOf(candidates, threatOf, most);
  const threats = groups.map((g) => g.threat);
  const low = Math.min(...threats);
  const wanted = low + score * (Math.max(...threats) - low);
  const best = groups.sort((a, b) => Math.abs(a.threat - wanted) - Math.abs(b.threat - wanted));
  return rng.pick(best.slice(0, config.difficulty.bosses.choices)).members;
}

/** Up to `most` different bosses for a score from 0 to 1. */
export const chooseBosses = (config: GameConfig, rng: Rng, most: number, score: number): readonly BossDef[] =>
  chooseGroup(config, rng, config.bossOrder, (boss) => bossThreat(config, boss).total, most, score);

/** The mini bosses of a Survival level: the same choice, among every boss with every skill. */
export const chooseMiniBosses = (config: GameConfig, rng: Rng, level: number, score: number): readonly MiniBoss[] =>
  chooseGroup(config, rng, survivalMiniBosses(config), (mini) => mini.threat, mostMiniBosses(config, level), score);

/** How many smaller ships escort the bosses of a level. */
export function escortCount(config: GameConfig, level: number): number {
  const e = config.difficulty.bosses.escorts;
  if (level < e.fromLevel) return 0;
  return Math.min(e.most, e.start + Math.floor((level - e.fromLevel) / e.every));
}
