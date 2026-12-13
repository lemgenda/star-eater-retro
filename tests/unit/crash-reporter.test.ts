import { describe, expect, it } from 'vitest';
import { installCrashReporter, type CrashSource } from '../../js/modules/core/crash-reporter.ts';
import { logRecords } from '../setup.ts';

type Listener = (event: never) => void;

function fakeSource(): CrashSource & { fire(type: string, event: object): void; count(): number } {
  const listeners = new Map<string, Set<Listener>>();
  const add = (type: string, listener: Listener): void => {
    const set = listeners.get(type) ?? new Set();
    set.add(listener);
    listeners.set(type, set);
  };
  const remove = (type: string, listener: Listener): void => {
    listeners.get(type)?.delete(listener);
  };
  return {
    addEventListener: add,
    removeEventListener: remove,
    fire(type, event) {
      for (const listener of listeners.get(type) ?? []) listener(event as never);
    },
    count: () => [...listeners.values()].reduce((n, set) => n + set.size, 0),
  };
}

describe('crash reporter', () => {
  it('logs uncaught errors and unhandled rejections as structured errors', () => {
    const source = fakeSource();
    installCrashReporter(source);
    source.fire('error', { error: new TypeError('bad'), message: 'bad', filename: 'main.js', lineno: 7 });
    source.fire('unhandledrejection', { reason: new RangeError('lost') });
    expect(logRecords.map((r) => [r.level, r.event, r.context['message']])).toEqual([
      ['error', 'app.uncaughtError', 'bad'],
      ['error', 'app.unhandledRejection', 'lost'],
    ]);
  });

  it('stops listening once disposed', () => {
    const source = fakeSource();
    const dispose = installCrashReporter(source);
    expect(source.count()).toBe(2);
    dispose();
    expect(source.count()).toBe(0);
  });
});
