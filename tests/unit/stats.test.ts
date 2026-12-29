import { describe, expect, it, vi } from 'vitest';
import { ACHIEVEMENTS, KILL_CAUSES, statRate, statsReportSchema, type StatsReport } from '../../shared/stats-contract.ts';
import { BOSS_IDS, COLLECTABLE_KINDS } from '../../js/modules/config/schemas.ts';
import { STEP } from '../../js/modules/core/game-loop.ts';
import { stepWorld } from '../../js/modules/simulation/simulation.ts';
import { NO_INPUT } from '../../js/modules/world/types.ts';
import { StatTracker } from '../../js/modules/stats/stat-tracker.ts';
import { stringsEn } from '../../js/modules/ui/strings-en.ts';
import { stringsHr } from '../../js/modules/ui/strings-hr.ts';
import { newWorld, runUntil } from '../helpers/world.ts';
import { logRecords } from '../setup.ts';

const SESSION = '11111111-1111-4111-8111-111111111111';

function tracker(enabled = true): { t: StatTracker; sent: StatsReport[] } {
  const sent: StatsReport[] = [];
  const t = new StatTracker(
    {
      enabled: () => enabled,
      send: (report) => {
        sent.push(report);
        return Promise.resolve([]);
      },
      earned: () => undefined,
    },
    SESSION,
  );
  return { t, sent };
}

describe('stat contract', () => {
  it('accepts every family and refuses unknown keys', () => {
    for (const cause of KILL_CAUSES) expect(statRate(`kills.${cause}`)).not.toBeNull();
    expect(statRate('pickups.goldStar')).toBe(5);
    expect(statRate('pickups.')).toBeNull();
    expect(statRate('time.active')).toBeNull();
    expect(statRate('cheats')).toBeNull();
  });

  it('accepts the per-mode families for both modes and no other mode', () => {
    for (const mode of ['campaign', 'endless']) {
      for (const family of ['pickups', 'spawns', 'expired', 'removed']) expect(statRate(`${mode}.${family}.greenStar`)).not.toBeNull();
    }
    expect(statRate('endless.perks.magnet')).toBe(1);
    expect(statRate('campaign.perks.magnet')).toBeNull();
    expect(statRate('arcade.pickups.greenStar')).toBeNull();
    // A report holding every per-mode key of every kind still fits the key limit.
    const deltas = Object.fromEntries(
      COLLECTABLE_KINDS.flatMap((k) => ['pickups', 'spawns', 'expired', 'removed'].map((f) => [`endless.${f}.${k}`, 1] as const)),
    );
    expect(statsReportSchema.safeParse({ sessionId: SESSION, activeS: 60, deltas }).success).toBe(true);
  });

  it('names and describes every achievement in both languages', () => {
    for (const a of ACHIEVEMENTS) {
      for (const table of [stringsEn, stringsHr] as Record<string, string>[]) {
        expect(table[`achievement.${a.id}`]).toBeTruthy();
        expect(table[`achievement.${a.id}.desc`]).toBeTruthy();
      }
    }
  });
});

describe('stat tracker', () => {
  it('leaves out what a wingman destroys', () => {
    const { t, sent } = tracker();
    const w = newWorld({ mode: 'endless' });
    t.attach(w);
    w.events.enqueue('enemy:killed', { id: 1, type: 'rammer.blue', points: 0, cause: 'wingman', pos: { x: 0, y: 0 } });
    w.events.enqueue('enemy:killed', { id: 2, type: 'rammer.blue', points: 1, cause: 'starBlaster', pos: { x: 0, y: 0 } });
    w.events.enqueue('shot:hit', { target: 'enemy', pos: { x: 0, y: 0 }, heading: 0, wingman: true });
    w.events.flush();
    t.flush();
    expect(sent.at(-1)?.deltas).toEqual({ 'kills.total': 1, 'kills.starBlaster': 1 });
    for (const report of sent) for (const key of Object.keys(report.deltas)) expect(statRate(key)).not.toBeNull();
  });

  it('opens the session, then sums events and play time into one report', () => {
    const { t, sent } = tracker();
    const w = newWorld({ mode: 'endless' });
    t.attach(w);
    expect(sent).toEqual([{ sessionId: SESSION, activeS: 0, deltas: {} }]);
    w.events.enqueue('enemy:killed', { id: 1, type: 'rammer.blue', points: 1, cause: 'starBlaster', pos: { x: 0, y: 0 } });
    w.events.enqueue('weapon:fired', { weapon: 'starBlaster', pos: { x: 0, y: 0 }, angle: 0 });
    w.events.enqueue('shot:hit', { target: 'enemy', pos: { x: 0, y: 0 }, heading: 0 });
    w.events.enqueue('level:cleared', { level: 80, bonus: 0, noHit: true });
    w.events.flush();
    w.run.playTime += 12.6;
    w.run.mastery.counters.beamEnergy += 40.5;
    expect(t.takeReport()).toEqual({
      sessionId: SESSION,
      activeS: 12,
      deltas: {
        'kills.total': 1,
        'kills.starBlaster': 1,
        'shots.starBlaster': 1,
        'hits.starBlaster': 1,
        'levels.cleared': 1,
        'sectors.cleared': 1,
        'sectors.flawless': 1,
        'energy.noseBeam': 40,
      },
    });
    w.run.playTime += 0.5;
    expect(t.takeReport()).toEqual({ sessionId: SESSION, activeS: 1, deltas: {} });
    expect(t.takeReport()).toBeNull();
  });

  it('splits collectable events and perk picks by mode', () => {
    const { t } = tracker();
    const w = newWorld({ startLevel: 4, invincible: true });
    t.attach(w);
    runUntil(w, (x) => x.flow.phase === 'active', 10);
    t.takeReport();
    w.events.enqueue('collectable:spawned', { id: 1, kind: 'greenStar' });
    w.events.enqueue('collectable:collected', { kind: 'greenStar', score: 1, combo: 1, pos: { x: 0, y: 0 }, swept: false });
    w.events.enqueue('collectable:expired', { kind: 'blueStar' });
    w.events.enqueue('perk:chosen', { perk: 'magnet', count: 1 });
    w.events.flush();
    expect(t.takeReport()?.deltas).toEqual({
      'campaign.spawns.greenStar': 1,
      'pickups.greenStar': 1,
      'campaign.pickups.greenStar': 1,
      'campaign.expired.blueStar': 1,
      'endless.perks.magnet': 1,
    });
  });

  it('counts the Gold Stars a level clear takes off the field', () => {
    const { t } = tracker();
    const w = newWorld({ startLevel: 4, invincible: true });
    t.attach(w);
    runUntil(w, (x) => x.flow.phase === 'active' && x.collectables.some((c) => c.kind === 'goldStar'), 20);
    t.takeReport();
    const left = w.collectables.filter((c) => c.kind === 'goldStar' && !c.dead).length;
    w.run.progress = w.config.rules.levelFlow.goal;
    stepWorld(w, NO_INPUT, STEP);
    expect(t.takeReport()?.deltas['campaign.removed.goldStar']).toBe(left);
  });

  it('sends nothing for a signed-out player', async () => {
    const { t, sent } = tracker(false);
    const w = newWorld();
    t.attach(w);
    t.add('deaths');
    await t.flush(false);
    expect(sent).toEqual([]);
  });

  it('counts losses, power-ups, bosses and wins, but no secondary pulse', () => {
    const { t } = tracker();
    const w = newWorld();
    t.attach(w);
    w.events.enqueue('ion:fired', { radius: 100, secondary: false });
    w.events.enqueue('ion:fired', { radius: 50, secondary: true });
    w.events.enqueue('weapon:fired', { weapon: 'noseBeam', pos: { x: 0, y: 0 }, angle: 0 });
    w.events.enqueue('player:damaged', { amount: 12.5, shield: 0, hull: 80, source: 'beam' });
    w.events.enqueue('player:hit', { livesLeft: 2, source: 'beam', hullDestroyed: false });
    w.events.enqueue('level:cleared', { level: 1, bonus: 0, noHit: true });
    w.events.enqueue('boss:defeated', { boss: BOSS_IDS[0], skill: null, reward: null, score: 0, pos: { x: 0, y: 0 }, size: 1, last: true });
    w.events.enqueue('game:victory', { score: 1 });
    w.events.flush();
    w.run.mastery.counters.starPowerSeconds += 3.9;
    expect(t.takeReport()?.deltas).toEqual({
      'skills.ionPulse': 1,
      'damage.taken': 12,
      deaths: 1,
      // The level with a goal and the one of the boss.
      'levels.cleared': 2,
      [`bosses.${BOSS_IDS[0]}`]: 1,
      'wins.campaign': 1,
      'skills.starPowerSeconds': 3,
    });
  });

  it('counts a level of two mini bosses once, when the last one falls', () => {
    const { t } = tracker();
    const w = newWorld({ mode: 'endless' });
    t.attach(w);
    const fallen = { boss: BOSS_IDS[0], skill: 'meteorSpread', reward: null, score: 0, pos: { x: 0, y: 0 }, size: 1 } as const;
    w.events.enqueue('boss:defeated', { ...fallen, last: false });
    w.events.flush();
    expect(t.takeReport()?.deltas ?? {}).toEqual({});
    w.events.enqueue('boss:defeated', { ...fallen, last: true });
    w.events.flush();
    expect(t.takeReport()?.deltas).toEqual({ 'levels.cleared': 1, 'sectors.cleared': 1 });
  });

  it('gives an Endless victory and a hit sector no campaign win or flawless sector', () => {
    const { t } = tracker();
    const w = newWorld({ mode: 'endless' });
    t.attach(w);
    w.events.enqueue('level:cleared', { level: 80, bonus: 0, noHit: false });
    w.events.enqueue('game:victory', { score: 1 });
    w.events.flush();
    expect(t.takeReport()?.deltas).toEqual({ 'levels.cleared': 1, 'sectors.cleared': 1 });
  });

  it('reports by itself at a badge and a game over, and stops listening once detached', async () => {
    const { t, sent } = tracker();
    const w = newWorld();
    const detach = t.attach(w);
    const deaths = (): number => sent.filter((r) => r.deltas['deaths'] === 1).length;
    for (const [i, end] of [
      () => {
        w.events.enqueue('mastery:badge', { track: 'blaster', badge: 'blaster-1' });
      },
      () => {
        w.events.enqueue('game:over', { score: 0, level: 1, canContinue: false });
      },
    ].entries()) {
      t.add('deaths');
      end();
      w.events.flush();
      await vi.waitFor(() => {
        expect(deaths()).toBe(i + 1);
      });
    }
    detach();
    w.events.enqueue('player:hit', { livesLeft: 0, source: 'beam', hullDestroyed: false });
    w.events.flush();
    expect(t.takeReport()).toBeNull();
  });

  it('announces earned achievements, and logs a failed report instead of throwing', async () => {
    const earned: string[] = [];
    let answer: () => Promise<string[]> = () => Promise.resolve(['first-blood']);
    const t = new StatTracker({
      enabled: () => true,
      send: () => answer(),
      earned: (ids) => {
        earned.push(...ids);
      },
    });
    expect(t.sessionId).toMatch(/^[0-9a-f-]{36}$/);
    t.add('deaths');
    await t.flush(true);
    expect(earned).toEqual(['first-blood']);
    answer = () => Promise.reject(new TypeError('network down'));
    t.add('deaths');
    await expect(t.flush(false)).resolves.toBeUndefined();
    expect(logRecords.map((r) => r.event)).toEqual(['stats.reportFailed']);
  });
});
