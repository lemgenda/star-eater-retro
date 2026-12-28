/**
 * Which bosses meet a player, and how many smaller ships escort them
 * (docs/implementation-plan.md, section 5.2, B2). The score of the player
 * places the wanted threat between the weakest and the strongest group the
 * level allows; the draw picks among the groups that fit best.
 */
import type { GameConfig } from '../config/game-config.ts';
import type { BossDef } from '../config/schemas.ts';
import type { Rng } from '../core/rng.ts';
import { bossThreat } from './threat.ts';

interface BossGroup {
  readonly bosses: readonly BossDef[];
  readonly threat: number;
}

/** Every group of up to `most` different bosses. */
function groupsOf(config: GameConfig, most: number): BossGroup[] {
  let groups: BossGroup[] = [{ bosses: [], threat: 0 }];
  for (const boss of config.bossOrder) {
    const { total } = bossThreat(config, boss);
    groups = groups.concat(groups.map((g) => ({ bosses: [...g.bosses, boss], threat: g.threat + total })));
  }
  return groups.filter((g) => g.bosses.length > 0 && g.bosses.length <= most);
}

/** Up to `most` different bosses for a score from 0 to 1. */
export function chooseBosses(config: GameConfig, rng: Rng, most: number, score: number): readonly BossDef[] {
  const groups = groupsOf(config, most);
  const threats = groups.map((g) => g.threat);
  const low = Math.min(...threats);
  const wanted = low + score * (Math.max(...threats) - low);
  const best = [...groups].sort((a, b) => Math.abs(a.threat - wanted) - Math.abs(b.threat - wanted));
  return rng.pick(best.slice(0, config.difficulty.bosses.choices)).bosses;
}

/** How many smaller ships escort the bosses of a level. */
export function escortCount(config: GameConfig, level: number): number {
  const e = config.difficulty.bosses.escorts;
  if (level < e.fromLevel) return 0;
  return Math.min(e.most, e.start + Math.floor((level - e.fromLevel) / e.every));
}
