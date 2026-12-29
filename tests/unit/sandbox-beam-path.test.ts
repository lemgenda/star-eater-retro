import { describe, expect, it } from 'vitest';
import { beamEnd, obstacleAt } from '../../sandbox/beam-path.ts';

const FROM = { x: 0, y: 100 };
const TO = { x: 400, y: 100 };
const bot = (x: number, r = 20) => ({ x, y: 100, r });

describe('the end of a beam in the workbench', () => {
  it('reaches its whole length when nothing is in the way', () => {
    expect(beamEnd(FROM, TO, 10, [], [bot(900)])).toEqual({ to: TO, bot: null, blocker: null });
  });

  it('ends at the nearest bot, half its own width before the hull', () => {
    const near = bot(200);
    const end = beamEnd(FROM, TO, 10, [], [bot(300), near]);
    expect(end).toMatchObject({ bot: near, blocker: 'drone' });
    expect(end.to.x).toBeCloseTo(200 - 20 - 5);
  });

  it.each(['circle', 'rect'] as const)('ends at a live %s and spares the bot behind it', (type) => {
    const end = beamEnd(FROM, TO, 10, [obstacleAt(type, { x: 150, y: 100 }, 'live', true)], [bot(300)]);
    expect(end).toMatchObject({ bot: null, blocker: type });
    expect(end.to.x).toBeLessThan(150);
  });

  it('passes through an obstacle that is only announced or gone', () => {
    const obstacles = (['telegraph', 'expired'] as const).map((state) => obstacleAt('circle', { x: 150, y: 100 }, state, true));
    expect(beamEnd(FROM, TO, 10, obstacles, []).to).toEqual(TO);
  });

  it('passes a band through its gap and ends at it beside the gap', () => {
    const up = [{ x: 200, y: 300 }, { x: 200, y: 0 }] as const;
    const band = (aligned: boolean) => obstacleAt('band', { x: 200, y: 150 }, 'live', aligned);
    expect(beamEnd(...up, 10, [band(true)], []).blocker).toBeNull();
    const stopped = beamEnd(...up, 10, [band(false)], []);
    expect(stopped.blocker).toBe('band');
    expect(stopped.to.y).toBeCloseTo(150 + 21 + 5);
  });
});
