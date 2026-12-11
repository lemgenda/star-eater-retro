/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { bossDef } from '../../js/modules/config/game-config.ts';
import { createBoss } from '../../js/modules/bosses/boss-system.ts';
import { Cutscene, sceneFor, sceneText } from '../../js/modules/ui/cutscene.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { newWorld } from '../helpers/world.ts';

function bossWorld(): ReturnType<typeof newWorld> {
  return newWorld({ startLevel: 15 });
}

describe('boss cutscenes', () => {
  beforeEach(() => {
    setLocale('en');
  });

  it('follows the flow phase', () => {
    const w = bossWorld();
    expect(sceneFor(w)).toBe('intro');
    w.flow.phase = 'bossFight';
    expect(sceneFor(w)).toBe('none');
    w.flow.phase = 'bossDefeat';
    expect(sceneFor(w)).toBe('defeat');
    expect(sceneFor(null)).toBe('none');
  });

  it('names the boss and, on defeat, the power it unlocks', () => {
    const w = bossWorld();
    expect(sceneText(w, 'intro')).toEqual({ kicker: 'Warning', title: 'Meteor Commander', sub: 'Approaching' });
    expect(sceneText(w, 'defeat').sub).toBe('Radar unlocked');
  });

  it('gives mini-bosses no reward line', () => {
    const w = newWorld({ startLevel: 90, mode: 'endless' });
    w.bosses.length = 0;
    createBoss(w, bossDef(w.config, 'skullReaper'), true, 0, 1);
    expect(w.bosses[0]?.mini).toBe(true);
    expect(sceneText(w, 'defeat').sub).toBe('');
  });

  it('shows the scene with its words and length, and freezes when paused', () => {
    document.body.innerHTML = '<div id="r"><p id="k"></p><p id="t"></p><p id="s"></p></div>';
    const node = (id: string): HTMLElement => {
      const el = document.getElementById(id);
      if (el === null) throw new Error(id);
      return el;
    };
    const scene = new Cutscene({ root: node('r'), kicker: node('k'), title: node('t'), sub: node('s') });
    const w = bossWorld();
    scene.sync(w, true);
    expect(node('r').dataset['scene']).toBe('intro');
    expect(node('t').textContent).toBe('Meteor Commander');
    expect(node('r').style.getPropertyValue('--scene-duration')).toBe(`${String(w.config.rules.levelFlow.bossIntro)}s`);
    expect(node('r').classList.contains('is-paused')).toBe(true);
    w.flow.phase = 'bossFight';
    scene.sync(w, false);
    expect(node('r').dataset['scene']).toBe('none');
  });
});
