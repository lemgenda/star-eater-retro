/**
 * Sums a run's statistics while it is played (design Section 8.1) and
 * reports them as deltas at the moments the hangar profile is saved today
 * (level clear, boss defeated, badge, game over, victory) and on page
 * hide. Active time is the run's own play time, so pauses and menus never
 * count. One tracker lives per page load: its session id is what the
 * Worker measures play sessions by.
 */
import { modeStatKey, type StatsReport } from '../../../shared/stats-contract.ts';
import { OWN_SHIP, testShipKey, type TestShipCount } from '../../../shared/test-ships.ts';
import { errorContext, logger } from '../core/logger.ts';
import type { World } from '../world/types.ts';
import { detach } from '../core/detach.ts';
import { onLevelWon } from '../progression/level-end.ts';

/** The Worker takes at most an hour of play per report. */
const REPORT_MAX_S = 3600;

export interface StatSink {
  /** Whether the signed-in account keeps statistics; reports are dropped otherwise. */
  enabled(): boolean;
  /** Whether the player is a beta tester, whose Survival is also counted by the level of the ship. */
  tester?(): boolean;
  /** Send a report; answers the achievements it earned. */
  send(report: StatsReport, keepalive: boolean): Promise<string[]>;
  /** Achievements a report earned, for the announcer. */
  earned(ids: readonly string[]): void;
}

export class StatTracker {
  readonly sessionId: string;
  readonly #sink: StatSink;
  #deltas = new Map<string, number>();
  #world: World | null = null;
  /** The ship the run is counted for: a test level, `OWN_SHIP`, or null when nobody asks. */
  #ship: number | null = null;
  /** A test ship says nothing about its pilot: of such a run only the time counts for the player. */
  #lent = false;
  #lastPlay = 0;
  #lastBeam = 0;
  #lastStarPower = 0;
  #opened = false;

  constructor(sink: StatSink, sessionId: string = crypto.randomUUID()) {
    this.#sink = sink;
    this.sessionId = sessionId;
  }

  /** Follow a new run; answers the detacher. */
  attach(world: World): () => void {
    this.#world = world;
    this.#lastPlay = world.run.playTime;
    this.#lastBeam = world.run.mastery.counters.beamEnergy;
    this.#lastStarPower = world.run.mastery.counters.starPowerSeconds;
    this.#lent = world.run.testShip !== null;
    this.#ship = world.run.testShip ?? (this.#sink.tester?.() === true && world.run.mode === 'endless' ? OWN_SHIP : null);
    this.#addForShip('runs');
    this.#open();
    const e = world.events;
    const offs = [
      e.on('enemy:killed', (ev) => {
        // What a wingman destroys is not the player's.
        if (ev.cause === 'wingman') return;
        this.add('kills.total');
        this.add(`kills.${ev.cause}`);
      }),
      e.on('weapon:fired', (ev) => {
        if (ev.weapon === 'starBlaster') this.add('shots.starBlaster');
      }),
      e.on('shot:hit', (ev) => {
        if (ev.wingman !== true) this.add('hits.starBlaster');
      }),
      e.on('ion:fired', (ev) => {
        // Secondary pulses are not the player's (spec 20.5).
        if (!ev.secondary) this.add('skills.ionPulse');
      }),
      e.on('player:damaged', (ev) => {
        this.add('damage.taken', ev.amount);
      }),
      e.on('player:hit', () => {
        this.add('deaths');
      }),
      e.on('collectable:spawned', (ev) => {
        this.add(modeStatKey(world.run.mode, 'spawns', ev.kind));
      }),
      e.on('collectable:collected', (ev) => {
        this.add(`pickups.${ev.kind}`);
        this.add(modeStatKey(world.run.mode, 'pickups', ev.kind));
      }),
      e.on('collectable:expired', (ev) => {
        this.add(modeStatKey(world.run.mode, 'expired', ev.kind));
      }),
      e.on('collectable:removed', (ev) => {
        this.add(modeStatKey(world.run.mode, 'removed', ev.kind));
      }),
      e.on('perk:chosen', (ev) => {
        this.add(`endless.perks.${ev.perk}`);
      }),
      onLevelWon(e, () => {
        this.add('levels.cleared');
        this.#addForShip('levels');
        if (world.run.mode === 'endless') this.add('sectors.cleared');
        this.flushSoon();
      }),
      e.on('level:cleared', (ev) => {
        if (world.run.mode === 'endless' && ev.noHit) this.add('sectors.flawless');
      }),
      e.on('boss:defeated', (ev) => {
        // The mini bosses of the campaign are no boss victories.
        if (ev.skill === null) {
          this.add(`bosses.${ev.boss}`);
          this.#addForShip('bosses');
        }
        this.flushSoon();
      }),
      e.on('mastery:badge', () => {
        this.flushSoon();
      }),
      e.on('game:over', () => {
        this.#addForShip('losses');
        this.flushSoon();
      }),
      e.on('game:victory', () => {
        if (world.run.startMode === 'campaign') this.add('wins.campaign');
        this.flushSoon();
      }),
    ];
    return () => {
      this.flushSoon();
      for (const off of offs) off();
    };
  }

  add(key: string, amount = 1): void {
    if (!this.#lent) this.#put(key, amount);
  }

  #addForShip(count: TestShipCount, amount = 1): void {
    if (this.#ship !== null) this.#put(testShipKey(this.#ship, count), amount);
  }

  #put(key: string, amount: number): void {
    this.#deltas.set(key, (this.#deltas.get(key) ?? 0) + amount);
  }

  /** The report since the last one, or null when nothing happened. Exposed for tests. */
  takeReport(): StatsReport | null {
    const world = this.#world;
    let activeS = 0;
    if (world !== null) {
      activeS = Math.min(REPORT_MAX_S, Math.floor(world.run.playTime - this.#lastPlay));
      this.#lastPlay += activeS;
      if (activeS > 0) this.#addForShip('playedS', activeS);
      const beam = Math.floor(world.run.mastery.counters.beamEnergy - this.#lastBeam);
      this.#lastBeam += beam;
      if (beam > 0) this.add('energy.noseBeam', beam);
      const power = Math.floor(world.run.mastery.counters.starPowerSeconds - this.#lastStarPower);
      this.#lastStarPower += power;
      if (power > 0) this.add('skills.starPowerSeconds', power);
    }
    const deltas: Record<string, number> = {};
    for (const [key, value] of this.#deltas) {
      const whole = Math.floor(value);
      if (whole > 0) deltas[key] = whole;
    }
    this.#deltas = new Map();
    if (activeS === 0 && Object.keys(deltas).length === 0) return null;
    return { sessionId: this.sessionId, activeS, deltas };
  }

  /** Report on the next tick, after the event batch that triggered it. */
  flushSoon(): void {
    queueMicrotask(() => {
      detach(this.flush(false), 'stats.flushRejected');
    });
  }

  /** Report now; `keepalive` lets the request outlive a closing page. */
  async flush(keepalive: boolean): Promise<void> {
    const report = this.takeReport();
    if (report === null || !this.#sink.enabled()) return;
    await this.#send(report, keepalive);
  }

  /** Open the play session at its start, so its wall time bounds later reports. */
  #open(): void {
    if (this.#opened || !this.#sink.enabled()) return;
    this.#opened = true;
    detach(this.#send({ sessionId: this.sessionId, activeS: 0, deltas: {} }, false), 'stats.openRejected');
  }

  async #send(report: StatsReport, keepalive: boolean): Promise<void> {
    try {
      const earned = await this.#sink.send(report, keepalive);
      if (earned.length > 0) this.#sink.earned(earned);
    } catch (error) {
      logger.warning('stats.reportFailed', { activeS: report.activeS, ...errorContext(error) });
    }
  }
}
