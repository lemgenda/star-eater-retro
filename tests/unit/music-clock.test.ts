import { afterEach, describe, expect, it, vi } from 'vitest';
import { ContextKeeper } from '../../js/modules/audio/context-keeper.ts';
import { createTicker, IntervalTicker, WorkerTicker } from '../../js/modules/audio/music/ticker.ts';
import { logRecords } from '../setup.ts';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

class FakeWorker extends EventTarget {
  readonly posted: number[] = [];
  terminated = false;
  postMessage(ms: number): void {
    this.posted.push(ms);
  }
  terminate(): void {
    this.terminated = true;
  }
}

describe('tickers', () => {
  it('ticks on an interval and stops', () => {
    vi.useFakeTimers();
    const ticker = new IntervalTicker(25);
    let ticks = 0;
    ticker.start(() => (ticks += 1));
    vi.advanceTimersByTime(100);
    ticker.stop();
    vi.advanceTimersByTime(100);
    expect(ticks).toBe(4);
  });

  it('ticks from worker messages and falls back to an interval when the worker fails', () => {
    vi.useFakeTimers();
    const worker = new FakeWorker();
    const ticker = new WorkerTicker(25, worker as unknown as Worker);
    let ticks = 0;
    ticker.start(() => (ticks += 1));
    expect(worker.posted).toEqual([25]);
    worker.dispatchEvent(new MessageEvent('message', { data: 'tick' }));
    expect(ticks).toBe(1);
    worker.dispatchEvent(Object.assign(new Event('error'), { message: 'boom' }));
    expect(worker.terminated).toBe(true);
    expect(logRecords.some((r) => r.event === 'audio.tickWorkerFailed')).toBe(true);
    vi.advanceTimersByTime(50);
    expect(ticks).toBe(3);
    ticker.stop();
    vi.advanceTimersByTime(50);
    expect(ticks).toBe(3);
    ticker.start(() => (ticks += 1));
    vi.advanceTimersByTime(25);
    expect(ticks).toBe(4);
    ticker.stop();
  });

  it('uses a worker where one exists and an interval otherwise', () => {
    vi.stubGlobal('Worker', undefined);
    expect(createTicker(25)).toBeInstanceOf(IntervalTicker);
    vi.stubGlobal('Worker', FakeWorker);
    expect(createTicker(25)).toBeInstanceOf(WorkerTicker);
    class BlockedWorker extends FakeWorker {
      constructor() {
        super();
        throw new DOMException('blocked', 'SecurityError');
      }
    }
    vi.stubGlobal('Worker', BlockedWorker);
    expect(createTicker(25)).toBeInstanceOf(IntervalTicker);
    expect(logRecords.some((r) => r.event === 'audio.tickWorkerUnavailable')).toBe(true);
  });
});

describe('ContextKeeper', () => {
  it('resumes a context the browser stopped, unless the game is paused', async () => {
    const ctx = Object.assign(new EventTarget(), {
      state: 'running',
      resumes: 0,
      resume(): Promise<void> {
        this.resumes += 1;
        return this.resumes > 2 ? Promise.reject(new DOMException('no gesture', 'NotAllowedError')) : Promise.resolve();
      },
    });
    const page = new EventTarget();
    let paused = false;
    const keeper = new ContextKeeper(ctx as unknown as AudioContext, () => paused, page);
    ctx.dispatchEvent(new Event('statechange'));
    expect(ctx.resumes).toBe(0);
    ctx.state = 'interrupted';
    ctx.dispatchEvent(new Event('statechange'));
    expect(ctx.resumes).toBe(1);
    paused = true;
    page.dispatchEvent(new Event('pointerdown'));
    expect(ctx.resumes).toBe(1);
    paused = false;
    page.dispatchEvent(new Event('keydown'));
    expect(ctx.resumes).toBe(2);
    page.dispatchEvent(new Event('touchend'));
    await vi.waitFor(() => {
      expect(logRecords.some((r) => r.event === 'audio.reviveFailed')).toBe(true);
    });
    ctx.state = 'closed';
    keeper.revive();
    keeper.dispose();
    ctx.state = 'suspended';
    page.dispatchEvent(new Event('pointerdown'));
    expect(ctx.resumes).toBe(3);
  });
});
