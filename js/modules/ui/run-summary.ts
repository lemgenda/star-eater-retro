/**
 * The run summary on the result screen (project audit, UX plan 6.2 step
 * 4): time, enemies and bosses as tiles; levels or sectors cleared and, where
 * there are any, lasting upgrades, mastery uses gained per weapon, badges
 * earned and continues used as lines. It watches one
 * run's events from the moment the run is attached; the mastery gain is
 * measured from the counters the run started with.
 */
import type { EventBus } from '../core/event-bus.ts';
import { MASTERY_COUNTERS, type MasteryCounter } from '../../../shared/progress-contract.ts';
import type { CollectableKind } from '../config/schemas.ts';
import type { GameEvents } from '../world/events.ts';
import type { World } from '../world/types.ts';
import { t } from './i18n.ts';
import { formatNumber } from './numbers.ts';
import { duration } from './stats-panel.ts';
import type { StringKey } from './strings-en.ts';
import { onLevelWon } from '../progression/level-end.ts';

/** Pickups that grow the ship or its weapons for good (the hangar keeps them). */
const UPGRADES: ReadonlySet<CollectableKind> = new Set(['hullPlate', 'shieldUpgrade', 'ammoStorage', 'batteryBank']);

const COUNTER_TEXT: Readonly<Record<MasteryCounter, StringKey>> = {
  blasterShots: 'summary.blasterShots',
  beamEnergy: 'summary.beamEnergy',
  ionPulses: 'summary.ionPulses',
  starPowerSeconds: 'summary.starPowerSeconds',
  shieldSeconds: 'summary.shieldSeconds',
  shieldRegenerated: 'summary.shieldRegenerated',
  thrustSeconds: 'summary.thrustSeconds',
};

export interface SummaryLine {
  readonly label: string;
  readonly value: string;
}

export class RunSummary {
  #world: World | null = null;
  #start: Record<MasteryCounter, number> | null = null;
  #cleared = 0;
  #upgrades = 0;
  #kills = 0;
  #badges: string[] = [];

  /** Start watching a run; returns the function that stops. */
  attach(world: World, events: EventBus<GameEvents>): () => void {
    this.#world = world;
    this.#start = { ...world.run.mastery.counters };
    this.#cleared = 0;
    this.#upgrades = 0;
    this.#kills = 0;
    this.#badges = [];
    const offs = [
      onLevelWon(events, () => {
        this.#cleared += 1;
      }),
      events.on('enemy:killed', (e) => {
        if (e.cause !== 'wingman') this.#kills += 1;
      }),
      events.on('collectable:collected', (e) => {
        if (UPGRADES.has(e.kind)) this.#upgrades += 1;
      }),
      events.on('mastery:badge', (e) => {
        this.#badges.push(e.badge);
      }),
    ];
    return () => {
      for (const off of offs) off();
    };
  }

  /** Time, enemies and bosses; empty before any run. */
  tiles(): SummaryLine[] {
    const world = this.#world;
    if (world === null) return [];
    return [
      { label: t('pause.time'), value: duration(world.run.playTime) },
      { label: t('over.enemies'), value: formatNumber(this.#kills) },
      { label: t('over.bosses'), value: formatNumber(world.run.bossesDefeated) },
    ];
  }

  /** The lines for the result screen; empty before any run. */
  lines(): SummaryLine[] {
    const world = this.#world;
    const start = this.#start;
    if (world === null || start === null) return [];
    const endless = world.run.mode === 'endless';
    const gains = MASTERY_COUNTERS.flatMap((c) => {
      const gained = Math.floor(world.run.mastery.counters[c] - start[c]);
      return gained > 0 ? [t(COUNTER_TEXT[c], { count: formatNumber(gained) })] : [];
    });
    const lines: SummaryLine[] = [
      { label: t('summary.levels'), value: formatNumber(this.#cleared) },
    ];
    if (this.#upgrades > 0) lines.push({ label: t('summary.upgrades'), value: formatNumber(this.#upgrades) });
    if (gains.length > 0) lines.push({ label: t('summary.mastery'), value: gains.join(', ') });
    if (this.#badges.length > 0) lines.push({ label: t('summary.badges'), value: this.#badges.join(', ') });
    if (endless && world.run.continues > 0) lines.push({ label: t('summary.continues'), value: formatNumber(world.run.continues) });
    return lines;
  }
}
