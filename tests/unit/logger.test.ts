import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureLogger, errorContext, logger, type LogRecord } from '../../js/modules/core/logger.ts';
import { logRecords } from '../setup.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('logger', () => {
  it('drops records below the minimum level', () => {
    configureLogger({ minLevel: 'warning' });
    logger.debug('test.debug');
    logger.info('test.info');
    logger.warning('test.warning', { a: 1 });
    logger.error('test.error');
    expect(logRecords.map((r) => [r.level, r.event])).toEqual([
      ['warning', 'test.warning'],
      ['error', 'test.error'],
    ]);
    expect(logRecords[0]?.context).toEqual({ a: 1 });
    expect(Number.isNaN(Date.parse(logRecords[0]?.time ?? ''))).toBe(false);
  });

  it('writes one JSON line per record to the matching console method', async () => {
    vi.resetModules();
    const fresh = await import('../../js/modules/core/logger.ts');
    const spies = {
      error: vi.spyOn(console, 'error').mockImplementation(() => undefined),
      warn: vi.spyOn(console, 'warn').mockImplementation(() => undefined),
      info: vi.spyOn(console, 'info').mockImplementation(() => undefined),
      debug: vi.spyOn(console, 'debug').mockImplementation(() => undefined),
    };
    fresh.configureLogger({ minLevel: 'debug' });
    fresh.logger.error('test.e');
    fresh.logger.warning('test.w');
    fresh.logger.info('test.i');
    fresh.logger.debug('test.d');
    const event = (spy: typeof spies.error): string => {
      const line: unknown = spy.mock.calls[0]?.[0];
      if (typeof line !== 'string') throw new Error('no line');
      const record: LogRecord = JSON.parse(line) as LogRecord;
      return record.event;
    };
    expect([event(spies.error), event(spies.warn), event(spies.info), event(spies.debug)]).toEqual([
      'test.e',
      'test.w',
      'test.i',
      'test.d',
    ]);
  });
});

describe('errorContext', () => {
  it('keeps the name and message of an Error, and stringifies anything else', () => {
    expect(errorContext(new RangeError('too far'))).toEqual({ name: 'RangeError', message: 'too far' });
    expect(errorContext('plain')).toEqual({ value: 'plain' });
    expect(errorContext(undefined)).toEqual({ value: 'undefined' });
  });
});
