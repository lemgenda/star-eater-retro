import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../js/modules/core/event-bus.ts';
import { STEP, startLoop, type FrameScheduler } from '../../js/modules/core/game-loop.ts';
import { approachFactor, clamp, lerp, turnToward, wrapAngle } from '../../js/modules/core/math.ts';
import { Rng } from '../../js/modules/core/rng.ts';
import { signal } from '../../js/modules/core/signal.ts';
import { IllegalTransitionError, StateMachine } from '../../js/modules/core/state-machine.ts';
import { add, angleOf, clampLength, distPointSegment, distance, fromAngle, length, normalize, rotate, sub } from '../../js/modules/core/vec2.ts';
import { logRecords } from '../setup.ts';

const noFault = (error: unknown): never => {
  throw error;
};

describe('Rng', () => {
  it('is deterministic for a seed', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    for (let i = 0; i < 100; i++) expect(a.float()).toBe(b.float());
  });

  it('differs between seeds', () => {
    expect(new Rng(1).float()).not.toBe(new Rng(2).float());
  });

  it('keeps float in [0, 1) and int inclusive', () => {
    const rng = new Rng(7);
    const seen = new Set<number>();
    for (let i = 0; i < 5000; i++) {
      const f = rng.float();
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
      seen.add(rng.int(1, 3));
    }
    expect([...seen].sort()).toEqual([1, 2, 3]);
  });

  it('follows weights', () => {
    const rng = new Rng(9);
    let heavy = 0;
    for (let i = 0; i < 10_000; i++) {
      if (rng.weighted([{ value: 'a', weight: 9 }, { value: 'b', weight: 1 }, { value: 'c', weight: 0 }]) === 'a') heavy++;
    }
    expect(heavy / 10_000).toBeCloseTo(0.9, 1);
  });

  it('throws on empty or weightless input', () => {
    const rng = new Rng(1);
    expect(() => rng.pick([])).toThrow(RangeError);
    expect(() => rng.weighted([{ value: 1, weight: 0 }])).toThrow(RangeError);
  });
});

describe('vec2 and math', () => {
  it('does vector arithmetic', () => {
    expect(add({ x: 1, y: 2 }, { x: 3, y: 4 })).toEqual({ x: 4, y: 6 });
    expect(sub({ x: 1, y: 2 }, { x: 3, y: 4 })).toEqual({ x: -2, y: -2 });
    expect(length({ x: 3, y: 4 })).toBe(5);
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
    expect(normalize({ x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
    expect(length(normalize({ x: 5, y: 5 }))).toBeCloseTo(1);
    expect(length(clampLength({ x: 30, y: 40 }, 10))).toBeCloseTo(10);
    expect(angleOf(fromAngle(1.2))).toBeCloseTo(1.2);
    const r = rotate({ x: 1, y: 0 }, Math.PI / 2);
    expect(r.x).toBeCloseTo(0);
    expect(r.y).toBeCloseTo(1);
  });

  it('measures point to segment distance', () => {
    expect(distPointSegment({ x: 5, y: 5 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(5);
    expect(distPointSegment({ x: -3, y: 4 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(5);
    expect(distPointSegment({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 })).toBe(5);
  });

  it('wraps and turns angles', () => {
    expect(wrapAngle(3 * Math.PI)).toBeCloseTo(Math.PI);
    expect(wrapAngle(-3 * Math.PI)).toBeCloseTo(Math.PI);
    expect(turnToward(0, 1, 0.25)).toBeCloseTo(0.25);
    expect(turnToward(0, 0.1, 0.25)).toBeCloseTo(0.1);
    expect(clamp(5, 0, 3)).toBe(3);
    expect(lerp(0, 10, 0.5)).toBe(5);
    expect(approachFactor(1, 0.1)).toBeGreaterThan(0.99);
  });
});

describe('EventBus', () => {
  interface Events {
    ping: { n: number };
  }

  it('emits immediately and queues until flush', () => {
    const bus = new EventBus<Events>();
    const got: number[] = [];
    const off = bus.on('ping', (e) => got.push(e.n));
    bus.emit('ping', { n: 1 });
    bus.enqueue('ping', { n: 2 });
    expect(got).toEqual([1]);
    expect(bus.pending).toBe(1);
    bus.flush();
    expect(got).toEqual([1, 2]);
    off();
    bus.emit('ping', { n: 3 });
    expect(got).toEqual([1, 2]);
  });
});

describe('StateMachine', () => {
  type S = 'a' | 'b' | 'c';
  const table = { a: ['b'], b: ['c', 'a'], c: [] } as const satisfies Record<S, readonly S[]>;

  it('allows table transitions and notifies', () => {
    const fsm = new StateMachine<S>('a', table);
    const seen: string[] = [];
    fsm.onChange((from, to) => seen.push(`${from}>${to}`));
    fsm.transition('b');
    fsm.transition('c');
    expect(fsm.state).toBe('c');
    expect(seen).toEqual(['a>b', 'b>c']);
  });

  it('throws a typed error and logs on illegal transitions', () => {
    const fsm = new StateMachine<S>('a', table);
    expect(() => {
      fsm.transition('c');
    }).toThrow(IllegalTransitionError);
    expect(logRecords.some((r) => r.event === 'state.illegalTransition')).toBe(true);
  });
});

describe('signal', () => {
  it('replays the current value, then notifies on change only', () => {
    const s = signal(1);
    const fn = vi.fn();
    s.subscribe(fn);
    s.set(1);
    s.set(2);
    expect(s.get()).toBe(2);
    expect(fn.mock.calls).toEqual([[1], [2]]);
  });
});

describe('game loop', () => {
  function fakeScheduler(): FrameScheduler & { tick(ms: number): void } {
    let now = 0;
    let pending: ((t: number) => void) | null = null;
    return {
      request(cb) {
        pending = cb;
        return 1;
      },
      cancel() {
        pending = null;
      },
      now: () => now,
      tick(ms) {
        now += ms;
        const cb = pending;
        pending = null;
        cb?.(now);
      },
    };
  }

  it('runs fixed steps and interpolates', () => {
    const sched = fakeScheduler();
    const steps: number[] = [];
    const alphas: number[] = [];
    const stop = startLoop({ step: (dt) => steps.push(dt), render: (a) => alphas.push(a), fault: noFault }, sched);
    sched.tick(1000 / 30);
    expect(steps).toHaveLength(2);
    expect(steps[0]).toBe(STEP);
    sched.tick(1000 / 120);
    expect(alphas.at(-1)).toBeCloseTo(0.5, 1);
    stop();
    sched.tick(100);
    expect(alphas).toHaveLength(2);
  });

  it('caps catch-up after a long stall', () => {
    const sched = fakeScheduler();
    let steps = 0;
    startLoop({ step: () => steps++, render: () => undefined, fault: noFault }, sched);
    sched.tick(10_000);
    expect(steps).toBeLessThanOrEqual(5);
  });

  it('stops and reports a frame that throws instead of dying silently', () => {
    const sched = fakeScheduler();
    const faults: unknown[] = [];
    const boom = new Error('step failed');
    let steps = 0;
    startLoop(
      {
        step: () => {
          steps++;
          throw boom;
        },
        render: () => undefined,
        fault: (error) => faults.push(error),
      },
      sched,
    );
    sched.tick(1000 / 30);
    sched.tick(1000 / 30);
    expect(faults).toEqual([boom]);
    expect(steps).toBe(1);
  });
});
