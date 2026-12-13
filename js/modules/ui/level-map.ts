/**
 * The level map on the title screen (project audit, UX plan 6.1 step 6):
 * the campaign as tiers of levels, each ending in its boss, marked beaten,
 * reached or ahead from the best level on this device, then Endless Mode
 * once it is unlocked. The state is spelled out in words, never by colour
 * alone.
 */
import type { GameConfig } from '../config/game-config.ts';
import type { BossId } from '../config/schemas.ts';
import type { MetaProgress } from '../persistence/meta-progress.ts';
import { campaignEnd } from '../progression/level-planner.ts';
import { make, setText } from './dom.ts';
import { t } from './i18n.ts';
import type { StringKey } from './strings-en.ts';

type TierState = 'beaten' | 'reached' | 'ahead';

export interface MapTier {
  readonly from: number;
  readonly to: number;
  readonly boss: BossId;
  readonly state: TierState;
}

const STATE_TEXT: Readonly<Record<TierState, StringKey>> = {
  beaten: 'map.beaten',
  reached: 'map.reached',
  ahead: 'map.ahead',
};

/** The campaign tiers: from the level after one boss to the next boss. */
export function mapTiers(config: GameConfig, meta: MetaProgress): MapTier[] {
  let from = 1;
  return config.progression.bossLevels.map((b, i) => {
    const state: TierState = i < meta.bossesDefeated ? 'beaten' : Math.max(1, meta.bestLevel) >= from ? 'reached' : 'ahead';
    const tier = { from, to: b.level, boss: b.boss, state };
    from = b.level + 1;
    return tier;
  });
}

export class LevelMap {
  readonly #list: HTMLOListElement;
  readonly #best: HTMLElement;
  readonly #config: GameConfig;

  constructor(config: GameConfig, list: HTMLOListElement, best: HTMLElement) {
    this.#config = config;
    this.#list = list;
    this.#best = best;
  }

  render(meta: MetaProgress): void {
    const items = mapTiers(this.#config, meta).map((tier) => {
      const item = make('li', undefined, 'level-tier');
      item.dataset['state'] = tier.state;
      item.append(
        make('span', t('map.levels', { from: tier.from, to: tier.to }), 'level-tier-range'),
        make('span', t(`boss.${tier.boss}`), 'level-tier-boss'),
        make('span', t(STATE_TEXT[tier.state]), 'level-tier-state'),
      );
      return item;
    });
    if (meta.endlessUnlocked) {
      const item = make('li', undefined, 'level-tier');
      item.dataset['state'] = 'reached';
      item.append(
        make('span', t('map.endless', { from: campaignEnd(this.#config) + 1 }), 'level-tier-range'),
        make('span', t('reward.endless'), 'level-tier-boss'),
        make('span', t('map.reached'), 'level-tier-state'),
      );
      items.push(item);
    }
    this.#list.replaceChildren(...items);
    this.#best.hidden = meta.bestLevel === 0;
    setText(this.#best, meta.bestLevel === 0 ? '' : t('map.best', { level: meta.bestLevel }));
  }
}
