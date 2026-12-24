/**
 * The mission row of the Endless HUD (spec 13.2).
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createBoss } from '../../js/modules/bosses/boss-system.ts';
import { bossDef, enemyDef } from '../../js/modules/config/game-config.ts';
import { ENEMY_TYPE_IDS } from '../../js/modules/config/schemas.ts';
import { enemyName } from '../../js/modules/ui/enemy-name.ts';
import { setLocale, t } from '../../js/modules/ui/i18n.ts';
import { clock, MissionPanel } from '../../js/modules/ui/mission-panel.ts';
import { missionCard } from '../../js/modules/ui/run-notices.ts';
import type { Mission, World } from '../../js/modules/world/types.ts';
import { installCanvas, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { config, newWorld } from '../helpers/world.ts';

const text = (id: string): string => document.getElementById(id)?.textContent ?? '';
const row = (): HTMLElement => {
  const el = document.getElementById('mission');
  if (el === null) throw new Error('no mission row');
  return el;
};

function setup() {
  loadIndexHtml();
  const rec = installCanvas();
  const get = vi.fn((name: string) => Object.assign(document.createElement('canvas'), { title: name }));
  return { panel: new MissionPanel({ get, style: 'futuristic' }), get, rec };
}

function on(mission: Mission | null): World {
  const w = newWorld({ mode: 'endless' });
  w.run.plan = { ...w.run.plan, mission };
  return w;
}

beforeEach(() => {
  setLocale('en');
});

describe('mission row', () => {
  it('stays hidden in the campaign', () => {
    const { panel } = setup();
    panel.update(newWorld());
    expect(row().hidden).toBe(true);
    expect(document.getElementById('mission-heading')?.hidden).toBe(true);
  });

  it('counts kills with an empty target frame', () => {
    const { panel, get } = setup();
    const w = on({ id: 'killAll', goal: 16 });
    w.run.progress = 7;
    panel.update(w);
    expect(row().hidden).toBe(false);
    expect(document.getElementById('mission-heading')?.hidden).toBe(false);
    expect(row().dataset['mission']).toBe('killAll');
    expect([text('mission-name'), text('mission-progress')]).toEqual(["Kill 'em all", '7 / 16']);
    expect(document.getElementById('mission-target-item')?.dataset['empty']).toBe('true');
    expect(get).not.toHaveBeenCalled();
  });

  it('shows the enemy to hunt by picture and name', () => {
    const { panel, get } = setup();
    panel.update(on({ id: 'hunt', goal: 6, target: 'beamShooter.pink' }));
    expect(text('mission-target-name')).toBe('Pink Beam Shooter');
    expect(get.mock.calls[0]?.[0]).toBe(enemyDef(config(), 'beamShooter.pink').sprite);
    expect(document.getElementById('mission-target-item')?.dataset['empty']).toBe('false');
  });

  it('counts the time down while surviving, and the pause between waves', () => {
    const { panel } = setup();
    const w = on({ id: 'survive', goal: 95 });
    w.run.sectorTime = 20.5;
    panel.update(w);
    expect(text('mission-progress')).toBe('1:15');
    w.run.plan = { ...w.run.plan, mission: { id: 'waves', goal: 3, size: 6 } };
    w.run.progress = 1;
    panel.update(w);
    expect(text('mission-progress')).toBe('1 / 3');
    w.run.recharge = 14.2;
    panel.update(w);
    expect(text('mission-progress')).toBe('0:15');
    expect(text('mission-progress-label')).toBe(t('mission.nextWave'));
    expect(row().dataset['recharge']).toBe('true');
  });

  it('takes turns through the bosses that are left', () => {
    const { panel } = setup();
    const w = on({ id: 'bosses', goal: 3 });
    const ids = ['theMachine', 'skullReaper', 'cosmicHorror'] as const;
    ids.forEach((id, i) => createBoss(w, bossDef(w.config, id), true, i, 3));
    const shown = (): Set<string> => {
      const names = new Set<string>();
      for (w.time = 0; w.time < 12; w.time += 1) {
        panel.update(w);
        names.add(text('mission-target-name'));
      }
      return names;
    };
    expect(shown()).toEqual(new Set(ids.map((id) => t(`boss.${id}`))));
    const [first] = w.bosses;
    if (first !== undefined) first.defeated = true;
    expect(shown()).toEqual(new Set([t('boss.skullReaper'), t('boss.cosmicHorror')]));
    expect(text('mission-progress')).toBe('1 / 3');
  });
});

describe('mission words', () => {
  it('writes the time as minutes and seconds', () => {
    expect([0, 0.2, 59.1, 60, 125].map(clock)).toEqual(['0:00', '0:01', '1:00', '1:00', '2:05']);
  });

  it('names every enemy and mission in both languages', () => {
    for (const locale of ['en', 'hr'] as const) {
      setLocale(locale);
      const names = ENEMY_TYPE_IDS.map(enemyName);
      expect(new Set(names).size).toBe(16);
      expect(names.join(' ')).not.toMatch(/enemy\.|\{/u);
      const missions: Mission[] = [
        { id: 'killAll', goal: 16 },
        { id: 'hunt', goal: 6, target: 'rammer.teal' },
        { id: 'survive', goal: 60 },
        { id: 'waves', goal: 3, size: 6 },
      ];
      for (const m of missions) expect(missionCard(m)?.text).toContain(String(m.goal));
      expect(missionCard({ id: 'bosses', goal: 2 })).toBeNull();
    }
    setLocale('en');
  });
});
